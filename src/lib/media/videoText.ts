// Tìm kiếm văn bản tiếng Việt cho chỉ mục video (thuần TypeScript, không gọi mạng, không gọi AI).
// - foldVi: bỏ dấu, đ → d, chữ thường để so khớp không phụ thuộc cách gõ.
// - BM25 trên từ đơn và cặp từ liền nhau (tên riêng tiếng Việt thường gồm 2 âm tiết: "bach dang", "ngo quyen").
// - looksHistorical: lọc thô lúc dựng chỉ mục, chỉ giữ video có dấu hiệu nói về lịch sử, di tích, lễ hội.

export function foldVi(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/**
 * Âm tiết quá phổ biến, không giúp phân biệt video. Không đưa vào đây những âm tiết mà khi bỏ dấu trùng với tên riêng
 * hay từ quan trọng: "đã/Đa" (Đống Đa), "đang/Đằng" (Bạch Đằng), "đến/đền", "có/Cổ" (Cổ Loa), "còn/Côn" (Côn Sơn),
 * "bạn/Bân" (núi Bân), "đó/đô", "để/đế", "mà/Mã" (Ô Mã Nhi), "lại/Lai" (Lê Lai), "với/voi", "trong/trống", "khi/khí".
 */
const STOPWORDS = new Set(
  "va cua la cac mot nhung cho nay thi duoc khong ra vao len bi se kia ay hay hoac nen vi toi chung ta the nao gi sao cung rat qua nhat hon nhu ve tu".split(
    " ",
  ),
);

/** Âm tiết đã bỏ dấu, theo thứ tự xuất hiện (giữ số, vd năm "938"). */
export function syllables(s: string): string[] {
  return foldVi(s)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
}

/** Từ khóa tìm kiếm: âm tiết không phải từ dừng, cộng cặp âm tiết liền nhau ("bach_dang"). */
export function searchTerms(s: string): string[] {
  const syl = syllables(s).filter((t) => !STOPWORDS.has(t));
  const out = [...syl];
  for (let i = 0; i + 1 < syl.length; i++) out.push(`${syl[i]}_${syl[i + 1]}`);
  return out;
}

/**
 * Tên gọi khác của cùng một người hay một nơi: phim thường chỉ ghi một tên ("Hoàng đế Quang Trung", "Kiếp Bạc")
 * trong khi đề bài ghi tên khác ("Nguyễn Huệ", "Vạn Kiếp"). Thêm các tên gọi khác vào câu tìm để không bỏ sót.
 */
const PERSON_ALIASES: string[][] = [
  ["Quang Trung", "Nguyễn Huệ"],
  ["Trần Hưng Đạo", "Trần Quốc Tuấn", "Hưng Đạo Vương"],
  ["Lê Lợi", "Lê Thái Tổ"],
  ["Ngô Quyền", "Ngô Vương"],
  ["Nguyễn Trãi", "Ức Trai"],
  ["Vạn Kiếp", "Kiếp Bạc"],
  ["Lam Sơn", "Lam Kinh"],
].map((names) => names.map((n) => syllables(n).join(" ")));

/** Câu tìm cộng thêm tên gọi khác của những người có trong câu. */
export function expandAliases(query: string): string {
  const text = ` ${syllables(query).join(" ")} `;
  const extra = new Set<string>();
  for (const names of PERSON_ALIASES) {
    if (names.some((n) => text.includes(` ${n} `))) for (const n of names) if (!text.includes(` ${n} `)) extra.add(n);
  }
  return extra.size ? `${query} ${[...extra].join(" ")}` : query;
}

/** Văn bản (đã bỏ dấu) có chứa cụm từ (so theo ranh giới âm tiết) hay không. */
export function hasPhrase(foldedText: string, phrase: string): boolean {
  const p = syllables(phrase).join(" ");
  if (!p) return false;
  return ` ${syllables(foldedText).join(" ")} `.includes(` ${p} `);
}

export interface SearchDoc {
  title: string;
  text: string;
}

/**
 * Cặp âm tiết quá chung chung (có trong rất nhiều video): khớp những cặp này không cho thấy video nói đúng chủ đề.
 * Chỉ mục lớn thì IDF đã hạ điểm các cặp này; chỉ mục nhỏ thì không, nên hạ thẳng trọng số.
 */
const GENERIC_PAIRS = new Set(
  [
    "di tich", "khu di", "lich su", "le hoi", "phim tai lieu", "tai lieu", "danh nhan", "phong su", "tin tuc", "viet nam",
    "dan toc", "anh hung", "thang long", "ha noi", "ky niem", "van hoa", "kham pha", "chien thang",
  ].map((p) => syllables(p).join("_")),
);

/** BM25 đơn giản: tiêu đề tính gấp đôi phần mô tả. */
export class Bm25 {
  /** Từ khóa → danh sách [chỉ số tài liệu, tần suất đã nhân trọng số]. */
  private readonly postings = new Map<string, [number, number][]>();
  private readonly lens: number[] = [];
  private readonly avgLen: number;

  constructor(
    docs: SearchDoc[],
    private readonly k1 = 1.2,
    private readonly b = 0.75,
  ) {
    let total = 0;
    docs.forEach((d, i) => {
      const tf = new Map<string, number>();
      const add = (term: string, w: number) => tf.set(term, (tf.get(term) ?? 0) + w);
      for (const t of searchTerms(d.title)) add(t, 2);
      for (const t of searchTerms(d.text)) add(t, 1);
      let len = 0;
      for (const [term, v] of tf) {
        len += v;
        let list = this.postings.get(term);
        if (!list) this.postings.set(term, (list = []));
        list.push([i, v]);
      }
      this.lens.push(len);
      total += len;
    });
    this.avgLen = docs.length ? total / docs.length : 1;
  }

  get size(): number {
    return this.lens.length;
  }

  /**
   * Điểm của từng tài liệu có ít nhất một từ khóa: chỉ số tài liệu → { điểm, số từ đơn khớp, số cặp từ khớp }.
   * Cặp từ khớp nghĩa là khớp cả cụm tên riêng nên được tính nặng hơn.
   */
  score(query: string): Map<number, { score: number; terms: number; pairs: number }> {
    const n = this.lens.length;
    const out = new Map<number, { score: number; terms: number; pairs: number }>();
    for (const term of new Set(searchTerms(query))) {
      const list = this.postings.get(term);
      if (!list) continue;
      const idf = Math.log(1 + (n - list.length + 0.5) / (list.length + 0.5));
      const pair = term.includes("_");
      const generic = pair && GENERIC_PAIRS.has(term);
      for (const [i, tf] of list) {
        const norm = tf + this.k1 * (1 - this.b + (this.b * this.lens[i]) / this.avgLen);
        const hit = out.get(i) ?? { score: 0, terms: 0, pairs: 0 };
        hit.score += (generic ? 0.3 : pair ? 1.5 : 1) * idf * ((tf * (this.k1 + 1)) / norm);
        // Cặp chung chung không tính là "khớp cụm tên riêng".
        if (pair && !generic) hit.pairs++;
        else hit.terms++;
        out.set(i, hit);
      }
    }
    return out;
  }
}

/** Cụm từ (đã bỏ dấu) cho thấy video có thể nói về lịch sử, di tích, lễ hội: dùng để lọc lúc dựng chỉ mục. */
const HISTORY_PHRASES = [
  // chung
  "lich su", "danh nhan", "di tich", "di san", "anh hung dan toc", "khoi nghia", "chien thang", "tran danh", "tran chien",
  "khang chien chong", "trieu dai", "hoang de", "nha vua", "phim tai lieu", "ky su", "bao tang", "co vat", "hien vat",
  "le hoi", "den tho", "lang mo", "thanh co", "kinh do", "hoang thanh", "van bia", "bia da", "sac phong", "nghe thuat quan su",
  // triều đại, thời kỳ, đối thủ
  "nha ngo", "nha dinh", "tien le", "nha ly", "nha tran", "nha ho", "hau le", "nha le", "le so", "nha mac", "trinh nguyen",
  "tay son", "nha nguyen", "bac thuoc", "nam han", "nguyen mong", "quan nguyen", "quan minh", "quan thanh", "quan xiem", "quan tong",
  // nhân vật
  "ngo quyen", "duong dinh nghe", "kieu cong tien", "hoang thao", "phung hung", "tran hung dao", "hung dao", "tran quoc tuan",
  "tran nhan tong", "tran thanh tong", "tran quang khai", "pham ngu lao", "yet kieu", "o ma nhi", "thoat hoan", "nguyen trai",
  "le loi", "le thai to", "le lai", "nguyen xi", "tran nguyen han", "nguyen hue", "quang trung", "nguyen nhac", "ngoc han",
  "ton si nghi", "sam nghi dong", "le chieu thong", "an duong vuong", "hai ba trung", "ly thuong kiet", "ly thai to",
  // nơi chốn, sự kiện, tác phẩm
  "bach dang", "co loa", "duong lam", "con son", "kiep bac", "van kiep", "luc dau giang", "lam kinh", "lam son", "dong da",
  "ngoc hoi", "rach gam", "xoai mut", "phu xuan", "nui ban", "chi lang", "xuong giang", "van don", "dien hong", "dong bo dau",
  "chuong duong", "ham tu", "binh ngo", "hich tuong si", "dai cao", "dai viet", "thang long",
].map((p) => syllables(p).join(" "));

/** Tiêu đề hoặc mô tả có dấu hiệu nói về lịch sử. */
export function looksHistorical(title: string, description: string): boolean {
  const text = ` ${syllables(`${title} ${description}`).join(" ")} `;
  return HISTORY_PHRASES.some((p) => text.includes(` ${p} `));
}

/** Thời lượng ISO 8601 của YouTube ("PT1H2M3S") → giây; sai định dạng thì null. */
export function parseIsoDuration(iso: unknown): number | null {
  if (typeof iso !== "string") return null;
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m || iso === "P" || iso === "PT") return null;
  const [, d, h, mi, s] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(mi ?? 0) * 60 + Number(s ?? 0);
}
