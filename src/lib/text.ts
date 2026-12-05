/** Ký tự chữ Hán / Nhật / Hàn (model đôi khi lọt ra giữa câu tiếng Việt, vd "lâm终"). */
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}　-〿＀-￯]+/gu;

const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

/** Can chi của một năm dương lịch (năm 4 là Giáp Tý). */
export function canChi(year: number): string {
  return `${CAN[(((year - 4) % 10) + 10) % 10]} ${CHI[(((year - 4) % 12) + 12) % 12]}`;
}

/** "Can Chi (năm)" đứng liền nhau, vd "Mậu Tý (1288)". Khoảng năm "(1287 - 1288)" không bắt. */
const CAN_CHI_YEAR = new RegExp(
  `(?<![\\p{L}\\p{M}])(${CAN.join("|")})\\s+(${CHI.join("|")}|Tị|Mẹo)(?![\\p{L}\\p{M}])(\\s*)\\((\\d{3,4})\\)`,
  "gu",
);

/**
 * Sửa can chi lệch với năm dương lịch đi kèm (model đôi khi ghép nhầm, vd "Mậu Tý (1258)" -> "Mậu Ngọ (1258)").
 * Năm dương lịch là mốc chắc chắn hơn nên lấy năm làm chuẩn.
 */
export function fixCanChi(text: string): string {
  return text.replace(CAN_CHI_YEAR, (whole, can: string, chi: string, space: string, year: string) => {
    const y = Number(year);
    if (y < 100 || y > 2100) return whole;
    const right = canChi(y);
    return `${can} ${chi}`.toLowerCase() === right.toLowerCase() ? whole : `${right}${space}(${year})`;
  });
}

/** Chữ số tiếng Anh lọt vào câu tiếng Việt (vd "mồng five Tết"). */
const EN_NUMBERS: Record<string, string> = {
  one: "một", two: "hai", three: "ba", four: "bốn", five: "năm",
  six: "sáu", seven: "bảy", eight: "tám", nine: "chín", ten: "mười",
};
// Chỉ đổi khi đứng sau chữ chỉ ngày tháng ("mồng five Tết"), để không đụng từ tiếng Việt trùng mặt chữ như "ten" (gỉ đồng).
const EN_NUMBER_WORD = new RegExp(
  `(?<=(?<![\\p{L}\\p{M}])(?:mồng|mùng|ngày|tháng)\\s+)(${Object.keys(EN_NUMBERS).join("|")})(?![\\p{L}\\p{M}])`,
  "giu",
);

/**
 * Chữ tục do model gõ trật (vd "binh đéo" thay cho "binh đao"). Nhân vật không bao giờ được nói tục,
 * nên sửa về chữ đúng nếu đoán được, còn lại thay bằng chữ trung tính.
 */
const PROFANITY_FIXES: [RegExp, string][] = [
  [/(?<![\p{L}\p{M}])binh đéo(?![\p{L}\p{M}])/giu, "binh đao"],
  [/(?<![\p{L}\p{M}])đéo(?![\p{L}\p{M}])/giu, "chẳng"],
  [/(?<![\p{L}\p{M}])(địt|đụ|đ[éè]o mẹ|đ[mM]|vãi lồn|lồn|cặc|buồi)(?![\p{L}\p{M}])/giu, ""],
];

function fixProfanity(text: string): string {
  return PROFANITY_FIXES.reduce((t, [re, to]) => t.replace(re, to), text);
}

const IS_LETTER = /[\p{L}\p{M}\p{N}]/u;

/**
 * Bỏ ký tự chữ Hán / Nhật / Hàn lọt vào câu. Cụm nằm giữa hai chữ cái thì thay bằng một dấu cách để hai từ hai bên
 * không dính vào nhau (vd "vây圍hãm" -> "vây hãm"); sau đó dọn khoảng trắng đôi, ngoặc rỗng, dấu cách trước dấu câu.
 */
export function stripCjk(text: string): string {
  if (!new RegExp(CJK.source, "u").test(text)) return text;
  return text
    .replace(CJK, (run: string, offset: number, s: string) =>
      IS_LETTER.test(s[offset - 1] ?? "") && IS_LETTER.test(s[offset + run.length] ?? "") ? " " : "",
    )
    .replace(/[(\[]\s*[)\]]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?…)\]])/g, "$1");
}

/**
 * Lưới an toàn cho nhân vật không được tự xưng "ta" (Bug #13, hiện chỉ Nguyễn Trãi, tự xưng "lão phu").
 * - "Ta" đầu câu → "Lão phu".
 * - "ta" đứng một mình giữa câu (không nằm trong cụm chỉ chung như "quân ta", "nước ta", "người ta", "chúng ta",
 *   "Đại Việt ta", "người đời ta"):
 *     rủ người nghe cùng làm ("chi bằng ta cùng...") → "chúng ta";
 *     kể việc quân ("ta thừa thắng", "bị ta vây", "ổ mai phục của ta") → "quân ta";
 *     còn lại ("hiền hữu hỏi ta", "lòng ta") → "lão phu".
 */
const SELF_INSTEAD_OF_TA: Partial<Record<string, string>> = { "nguyen-trai": "lão phu" };
const SENTENCE_START_TA = /(^|[.!?…:]\s+|\n\s*|["“'‘(]\s*)Ta(?=\s)/gu;
const LONE_TA = /(?<![\p{L}\p{M}])ta(?![\p{L}\p{M}])/giu;
/** Chữ đứng ngay trước "ta" khiến "ta" mang nghĩa chung, không phải tự xưng. */
const TA_COLLECTIVE_BEFORE = new Set([
  "quân", "nước", "người", "chúng", "bên", "phía", "đất", "dân", "triều", "binh", "tướng", "sĩ", "cõi", "xứ", "quê", "đời", "nhà", "phe",
]);
/** "ta" là một phần của từ ghép khác. */
const TA_COMPOUND_AFTER = new Set(["thán"]);
const TA_WAR_AFTER = new Set([
  "vây", "đánh", "tiến", "phá", "siết", "thừa", "truy", "đón", "chém", "bắt", "đuổi", "kéo", "đóng", "chặn", "phục", "hạ",
  "giành", "thắng", "dàn", "bày", "giữ", "dồn", "vượt", "chiếm", "lấy", "đốt",
]);
const TA_WAR_CONTEXT = /(mai phục|vòng vây|trận|đồn|thành|binh|quân|lũy|ải|giặc|thế trận|chiến)/iu;

function wordBefore(s: string, offset: number): string {
  return /([\p{L}\p{M}]+)[ \t]+$/u.exec(s.slice(Math.max(0, offset - 24), offset))?.[1] ?? "";
}
function wordAfter(s: string, offset: number): string {
  return /^[ \t]+([\p{L}\p{M}]+)/u.exec(s.slice(offset, offset + 24))?.[1]?.toLowerCase() ?? "";
}

/** Vị trí các chữ "ta" đứng một mình (có thể bị hiểu là tự xưng), bỏ qua các cụm chỉ chung. */
export function loneTaOffsets(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(LONE_TA)) {
    const i = m.index ?? 0;
    const before = wordBefore(text, i);
    // Đứng sau danh từ riêng viết hoa ("Đại Việt ta", "Lam Sơn ta") hoặc cụm chỉ chung: không phải tự xưng.
    if (before && (TA_COLLECTIVE_BEFORE.has(before.toLowerCase()) || /^\p{Lu}/u.test(before))) continue;
    if (TA_COMPOUND_AFTER.has(wordAfter(text, i + 2))) continue;
    out.push(i);
  }
  return out;
}

export function fixSelfAddress(text: string, characterId?: string): string {
  const self = characterId ? SELF_INSTEAD_OF_TA[characterId] : undefined;
  if (!self) return text;
  const Self = self[0].toUpperCase() + self.slice(1);
  let out = text.replace(SENTENCE_START_TA, `$1${Self}`);
  const lone = new Set(loneTaOffsets(out));
  if (lone.size === 0) return out;
  out = out.replace(LONE_TA, (ta: string, i: number, s: string) => {
    if (!lone.has(i)) return ta;
    const before = wordBefore(s, i).toLowerCase();
    const after = wordAfter(s, i + 2);
    const word =
      after === "cùng" || before === "bằng"
        ? "chúng ta"
        : TA_WAR_AFTER.has(after) || before === "bị" || (before === "của" && TA_WAR_CONTEXT.test(s.slice(Math.max(0, i - 30), i)))
          ? "quân ta"
          : self;
    return ta[0] === "T" ? word[0].toUpperCase() + word.slice(1) : word;
  });
  return out;
}

/**
 * Làm sạch lời đáp để hiển thị dạng văn xuôi: bỏ ký hiệu Markdown lọt ra (**, #, gạch đầu dòng), chữ tục gõ trật,
 * ký tự chữ Hán và chữ số tiếng Anh lọt vào, sửa can chi lệch năm, dù prompt đã dặn. Không đụng tới dấu tiếng Việt.
 */
export function cleanModelText(text: string, characterId?: string): string {
  return fixSelfAddress(stripCjk(fixProfanity(fixCanChi(text))), characterId)
    .replace(EN_NUMBER_WORD, (w) => EN_NUMBERS[w.toLowerCase()])
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/__(.+?)__/gs, "$1")
    .replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g, "$1$2")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^\s*\*{3,}\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n");
}
