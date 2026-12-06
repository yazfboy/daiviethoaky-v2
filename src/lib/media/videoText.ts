// Tìm kiếm văn bản tiếng Việt cho chỉ mục video (thuần TypeScript, không gọi mạng, không gọi AI).
// - foldVi: bỏ dấu, đ → d, chữ thường để so khớp không phụ thuộc cách gõ.
// - BM25 trên từ đơn và cặp từ liền nhau (tên riêng tiếng Việt thường gồm 2 âm tiết: "bach dang", "ngo quyen").
// - looksHistorical: lọc lúc dựng chỉ mục, chỉ giữ video nhắc tới nhân vật, triều đại, trận, di tích cụ thể.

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

/** Các tên gọi của cùng một người (đã bỏ dấu), kể cả chính tên đó. */
export function aliasesOf(name: string): string[] {
  const n = syllables(name).join(" ");
  return PERSON_ALIASES.find((g) => g.includes(n)) ?? [n];
}

/** Từ mượn hay gặp trong chú thích, vốn không có dấu: không tính khi đếm. */
const LOANWORDS = new Set(["video", "clip", "youtube", "online", "tv", "mv", "vlog", "digital"]);

/**
 * Chữ tiếng Việt bị mất dấu (AI đôi khi trả "Doan phim hoat hinh ve Nguyen Trai…"). Câu tiếng Việt bình thường có
 * 60–90% âm tiết mang dấu (kể cả đ, ă, â, ê, ô, ơ, ư); câu bị mất dấu thường dưới 15%. Câu ít âm tiết mang dấu một cách
 * tự nhiên ("Di tích Lam Kinh") vẫn trên 25%. Không tính chữ viết tắt in hoa (HTV, VTV) và từ mượn (video, YouTube).
 * Dưới 3 âm tiết thì không đủ căn cứ, coi như đủ dấu.
 */
export function lacksDiacritics(text: string): boolean {
  let total = 0;
  let marked = 0;
  for (const w of text.normalize("NFC").match(/\p{L}+/gu) ?? []) {
    if (w.length < 2 || (w.length <= 6 && w === w.toUpperCase()) || LOANWORDS.has(w.toLowerCase())) continue;
    total++;
    if (/[đĐ]/.test(w) || /[̀-ͯ]/.test(w.normalize("NFD"))) marked++;
  }
  return total >= 3 && marked / total < 0.25;
}

/**
 * Trọng tâm của đề bài tìm video (nơi, sự kiện, người hay tác phẩm được hỏi), để luật cứng kiểm đoạn cắt có nhắc tới
 * hay không. Lấy các cụm tên riêng viết hoa trong câu tìm, bỏ tên của nhân vật đang trò chuyện (và tên gọi khác của
 * họ), bỏ từ viết hoa đứng một mình ("quân Thanh") và cụm chung chung ("Việt Nam", "Thăng Long"). Cụm 2–3 âm tiết giữ
 * nguyên; cụm dài hơn (vd "Ngọc Hồi Đống Đa") tách thành từng cặp. Mỗi phần tử là một nhóm cách gọi tương đương
 * (đã bỏ dấu). Rỗng khi câu tìm không có tên riêng nào ngoài nhân vật: khi đó chỉ dựa vào bước kiểm định của AI.
 */
export function focusTerms(query: string, characterName: string): string[][] {
  const own = aliasesOf(characterName).map((a) => a.split(" "));
  const runs: string[][] = [];
  let cur: string[] = [];
  for (const w of query.normalize("NFC").split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    if (/^\p{Lu}/u.test(w)) cur.push(syllables(w).join(" "));
    else if (cur.length) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);

  const out: string[][] = [];
  const seen = new Set<string>();
  const add = (words: string[]) => {
    const phrase = words.join(" ");
    if (seen.has(phrase) || (words.length === 2 && GENERIC_PAIRS.has(words.join("_")))) return;
    seen.add(phrase);
    out.push(PERSON_ALIASES.find((g) => g.includes(phrase)) ?? [phrase]);
  };
  for (const run of runs) {
    // Cắt bỏ tên nhân vật đang trò chuyện ở bất kỳ vị trí nào trong cụm viết hoa.
    const segments: string[][] = [];
    let seg: string[] = [];
    for (let i = 0; i < run.length; ) {
      const name = own.find((a) => a.every((t, j) => run.at(i + j) === t));
      if (name) {
        if (seg.length) segments.push(seg);
        seg = [];
        i += name.length;
      } else {
        seg.push(run.at(i)!);
        i++;
      }
    }
    if (seg.length) segments.push(seg);
    for (const s of segments) {
      if (s.length < 2) continue;
      if (s.length <= 3) {
        add(s);
        continue;
      }
      // Cụm dài: tách từng cặp; cụm lẻ thì cặp cuối nhận thêm âm tiết thừa.
      for (let i = 0; s.length - i >= 2; ) {
        const take = s.length - i === 3 ? 3 : 2;
        add(s.slice(i, i + take));
        i += take;
      }
    }
  }
  return out;
}

/** Văn bản có nhắc ít nhất một cách gọi trong các nhóm trọng tâm không (không có nhóm nào thì coi như có). */
export function mentionsAny(text: string, groups: string[][]): boolean {
  if (groups.length === 0) return true;
  const t = ` ${syllables(text).join(" ")} `;
  return groups.some((g) =>
    g.some((p) => {
      const f = syllables(p).join(" ");
      return f.length > 0 && t.includes(` ${f} `);
    }),
  );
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

/**
 * Lọc lúc dựng chỉ mục. Phase 7 thu hẹp để chỉ mục vừa bộ nhớ Render free (512 MB): bản cũ giữ mọi video có một cụm
 * chung ("lễ hội", "lịch sử"...) hoặc cụm riêng so không dấu, nên lọt cả "quận Đống Đa", "xuân Bính Ngọ", "chưa có tiền lệ".
 * - So khớp CÓ DẤU (chữ thường), vì bỏ dấu thì trùng: "Bính Ngọ"/"Bình Ngô", "tiền lệ"/"Tiền Lê", "Quán Thánh"/"quân Thanh".
 * - Cụm đứng ngay sau "đường", "phố", "cầu", "quận", "trường"... là địa chỉ, tên công trình: không tính.
 * - Cụm riêng (nhân vật, triều đại, trận, di tích, tác phẩm) có mặt → giữ.
 * - Cụm riêng dễ trùng địa danh ngày nay (Đống Đa, Thăng Long, Vân Đồn...) → chỉ giữ khi có thêm cụm chung về lịch sử
 *   (hai địa danh dễ trùng đi cùng nhau chưa đủ).
 * - Tên dùng làm tên gọi việc ngày nay ("Chiến dịch Quang Trung", "tàu 015-Trần Hưng Đạo") không tính.
 * - Bản tin tổng hợp ("Bản tin…", "Điểm tin…", "Thời sự…"): chỉ xét tiêu đề.
 * - Chỉ có cụm chung → bỏ.
 * - Không xét phần chữ ký cuối mô tả (địa chỉ đài "..., Đống Đa, Hà Nội", link đăng ký).
 */
const GENERIC_PHRASES = [
  "lịch sử", "danh nhân", "di tích", "di sản", "anh hùng", "khởi nghĩa", "chiến thắng", "trận đánh", "trận chiến", "kháng chiến",
  "triều đại", "hoàng đế", "nhà vua", "vua", "danh tướng", "phim tài liệu", "ký sự", "bảo tàng", "cổ vật", "hiện vật", "lễ hội",
  "đền", "đền thờ", "lăng mộ", "thành cổ", "kinh đô", "hoàng thành", "văn bia", "bia đá", "sắc phong", "nghệ thuật quân sự",
  "tưởng niệm", "giỗ", "xâm lược", "thế kỷ",
];
const SPECIFIC_PHRASES = [
  // triều đại, thời kỳ, đối thủ
  "nhà ngô", "nhà đinh", "tiền lê", "nhà lý", "nhà trần", "nhà hồ", "hậu lê", "nhà lê", "lê sơ", "nhà mạc", "trịnh nguyễn",
  "tây sơn", "nhà nguyễn", "bắc thuộc", "nguyên mông", "quân nguyên", "quân minh", "quân thanh", "quân xiêm", "quân tống",
  // nhân vật
  "ngô quyền", "dương đình nghệ", "kiều công tiễn", "hoằng tháo", "trần hưng đạo", "hưng đạo", "trần quốc tuấn",
  "trần nhân tông", "trần thánh tông", "trần quang khải", "phạm ngũ lão", "yết kiêu", "ô mã nhi", "thoát hoan", "nguyễn trãi",
  "lê lợi", "lê thái tổ", "lê lai", "nguyễn xí", "trần nguyên hãn", "nguyễn huệ", "quang trung", "nguyễn nhạc", "ngọc hân",
  "tôn sĩ nghị", "sầm nghi đống", "lê chiêu thống", "an dương vương", "hai bà trưng", "lý thường kiệt", "lý thái tổ",
  // nơi chốn, sự kiện, tác phẩm
  "bạch đằng", "cổ loa", "đường lâm", "côn sơn", "kiếp bạc", "vạn kiếp", "lục đầu giang", "lam kinh", "lam sơn", "đống đa",
  "ngọc hồi", "rạch gầm", "xoài mút", "phú xuân", "núi bân", "chi lăng", "xương giang", "vân đồn", "diên hồng", "đông bộ đầu",
  "chương dương", "hàm tử", "bình ngô", "hịch tướng sĩ", "đại cáo", "đại việt", "thăng long", "nam hán",
];
/** Cụm riêng trùng tên quận, phường, cầu, công trình, nước khác ngày nay: cần thêm ngữ cảnh lịch sử. */
const AMBIGUOUS_PHRASES = new Set([
  "đống đa", "thăng long", "vân đồn", "đại việt", "nam hán", "chương dương", "hàm tử", "phú xuân", "ngọc hồi", "lam sơn",
  "côn sơn", "đường lâm", "cổ loa", "hưng đạo",
]);
/** Một hoặc hai chữ đứng ngay trước cho thấy cụm là địa chỉ, tên trường, tên công trình, tên gọi việc ngày nay. */
const ADDRESS_BEFORE = new Set([
  "đường", "phố", "cầu", "quận", "phường", "huyện", "xã", "thị trấn", "số", "ngõ", "ngách", "trường", "thpt", "thcs", "chợ",
  "tòa", "khu", "bến", "sân", "ga", "hồ", "viện", "đại lộ", "nút giao", "ngã tư", "ngã ba", "tuyến", "dự án", "chung cư",
  "công ty", "tập đoàn", "khách sạn", "nhà hát", "rạp", "hầm", "trạm", "cảng", "sân bay", "quảng trường", "công viên",
  "chiến dịch", "tàu", "biên đội", "giải", "cúp", "quỹ", "đề án", "phong trào", "chương trình",
]);

/** Chữ thường có dấu, tách theo chữ/số, nối bằng một dấu cách, hai đầu có dấu cách. */
function wordsVi(s: string): string {
  return ` ${s.normalize("NFC").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).join(" ")} `;
}

/** Cụm có xuất hiện ít nhất một lần mà không phải địa chỉ / tên công trình. */
function mentionsNotAddress(text: string, phrase: string): boolean {
  const needle = ` ${phrase} `;
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const before = text.slice(Math.max(0, i - 24), i).trim().split(" ");
    const one = before.at(-1) ?? "";
    const two = before.slice(-2).join(" ");
    // Số đứng ngay trước là số hiệu ("tàu 015-Trần Hưng Đạo", "số 91 Trần Hưng Đạo").
    if (!ADDRESS_BEFORE.has(one) && !ADDRESS_BEFORE.has(two) && !/^\d+$/.test(one)) return true;
  }
  return false;
}

/** Dòng mở đầu phần chữ ký của kênh (địa chỉ đài, link đăng ký...): từ dòng này trở đi không xét. */
const SIGNATURE_LINE = /^\s*[-_=*~—]{3,}\s*$|subscribe|đăng ký kênh|theo dõi kênh|kênh youtube chính thức|thông tin liên hệ|https?:\/\//iu;

/** Phần mô tả do người làm video viết, bỏ phần chữ ký lặp lại ở mọi video của kênh. */
function ownDescription(description: string): string {
  const lines = description.split(/\r?\n/);
  const cut = lines.findIndex((l) => SIGNATURE_LINE.test(l));
  return (cut < 0 ? lines : lines.slice(0, cut)).join("\n");
}

/** Bản tin tổng hợp nhiều chuyện: mô tả liệt kê đủ thứ tin, chỉ tính khi tiêu đề có cụm riêng. */
const NEWS_ROUNDUP_TITLE = /^\W*(\[[^\]]*\]\s*)?(bản tin|điểm tin|thời sự|tin nóng|tin tức|chuyển động|toàn cảnh|nhịp sống)/iu;

/** Video ngắn hơn mức này (thường là tin thời sự) chỉ giữ khi tiêu đề có cụm riêng. */
export const SHORT_VIDEO_SEC = 300;

/**
 * Tiêu đề hoặc mô tả có dấu hiệu nói về lịch sử (xem quy tắc ở trên).
 * durationSec (nếu đã biết): video ngắn dưới 5 phút phải có cụm riêng ngay trong tiêu đề, vì tin ngắn hay chỉ nhắc
 * lịch sử thoáng qua ở mô tả (vd tin chuẩn bị lễ hội ở đền thờ Ngô Quyền, không có cảnh trận Bạch Đằng).
 */
export function looksHistorical(title: string, description: string, durationSec?: number | null): boolean {
  const roundup = NEWS_ROUNDUP_TITLE.test(title.normalize("NFC"));
  const text = wordsVi(roundup ? title : `${title} ${ownDescription(description)}`);
  const specific = SPECIFIC_PHRASES.filter((p) => mentionsNotAddress(text, p));
  if (specific.length === 0) return false;
  if (typeof durationSec === "number" && durationSec < SHORT_VIDEO_SEC) {
    const titleText = wordsVi(title);
    if (!specific.some((p) => mentionsNotAddress(titleText, p))) return false;
  }
  if (specific.some((p) => !AMBIGUOUS_PHRASES.has(p))) return true;
  return GENERIC_PHRASES.some((p) => text.includes(` ${p} `));
}

/** Thời lượng ISO 8601 của YouTube ("PT1H2M3S") → giây; sai định dạng thì null. */
export function parseIsoDuration(iso: unknown): number | null {
  if (typeof iso !== "string") return null;
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m || iso === "P" || iso === "PT") return null;
  const [, d, h, mi, s] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(mi ?? 0) * 60 + Number(s ?? 0);
}
