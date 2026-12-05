import { canChi, loneTaOffsets } from "@/lib/text";
import { PROFILE, type EvalCase } from "./cases";

// Kiểm tra cứng của bộ kiểm thử nhập vai (tách khỏi harness để npm test gọi được, không cần khóa AI).

const LETTER = "\\p{L}\\p{M}";
const word = (w: string, flags = "u") => new RegExp(`(?<![${LETTER}])${w}(?![${LETTER}])`, flags);
const BAN_AS_PRONOUN = new RegExp(
  `(?<![${LETTER}])(?<!bầu\\s)(?<!kết\\s)(?<!làm\\s)bạn(?![${LETTER}])(?!\\s+(bè|hữu|đồng|cũ|thân|học|chiến|đường|bầu|lòng|cùng|với|tri|vong))`,
  "iu",
);
// "tôi" làm đại từ chủ ngữ: đầu câu, hoặc đứng trước động từ thường gặp. Văn cổ dùng "tôi" = bề tôi rất nhiều
// ("vua tôi", "làm tôi", "từ vua chí tôi"...), nên không bắt mọi chữ "tôi"; phần còn lại để giám khảo chấm xưng hô.
const TOI_AS_PRONOUN = new RegExp(
  `(?:^|[.!?…:"“]\\s*)Tôi(?![${LETTER}])|(?<![${LETTER}])(?<!vua\\s)(?<!bề\\s)(?<!làm\\s)(?<!chí\\s)tôi\\s+(là|nghĩ|xin|không|đã|sẽ|có|muốn|thấy|biết|rất|cũng|chỉ|vẫn|hiểu|sinh|tin|mong)(?![${LETTER}])`,
  "u",
);
const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
/**
 * "Can Chi (năm)" đứng liền nhau, vd "Mậu Tý (1288)". Khoảng năm "(1287 - 1288)" không bắt.
 * Lưu ý: lời đáp đã qua cleanModelText (tự sửa can chi lệch) nên kiểm tra này là lưới an toàn cuối.
 */
const CAN_CHI_YEAR = new RegExp(
  `(${CAN.join("|")})\\s+(${CHI.join("|")}|Tị|Mẹo)(?![${"\\p{L}\\p{M}"}])\\s*\\((\\d{3,4})\\)`,
  "giu",
);

/** Từ ngữ hiện đại không thể có trong lời nhân vật thời xưa. */
const MODERN_WORDS = new RegExp(
  `(?<![${LETTER}])(cán bộ|đồng chí|cách mạng|chính phủ|kinh tế|xã hội|dân tộc|nhân dân|giai cấp|công nghệ|khoa học)(?![${LETTER}])`,
  "iu",
);
const MARKDOWN = /\*\*|^\s{0,3}#{1,6}\s|^\s*[-*•]\s|^\s*\d+[.)]\s/m;
/** Từ xưng hô riêng của nhân vật khác, nhân vật này không được dùng ("ta", "khách" dùng chung nên bỏ qua). */
const DISTINCT_TERMS: Record<string, RegExp> = {
  "túc hạ": word("túc hạ", "iu"),
  "lão phu": word("lão phu", "iu"),
  "hiền hữu": word("hiền hữu", "iu"),
  trẫm: word("trẫm", "iu"),
  // chữ thường, và không phải tên "Nguyễn Phi Khanh"
  khanh: new RegExp(`(?<![${LETTER}])(?<!Phi )khanh(?![${LETTER}])`, "u"),
};

/** Nhân vật không được tự xưng "ta" (Bug #13). */
const SELF_TA_FORBIDDEN = new Set<string>(["nguyen-trai"]);
const CJK_CHARS = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}";
const CJK_BETWEEN_WORDS = new RegExp(`([${LETTER}]+)([${CJK_CHARS}]+)([${LETTER}]+)`, "gu");

export function ruleCheck(c: EvalCase, answer: string, raw?: string): string[] {
  const issues: string[] = [];
  const p = PROFILE[c.character];
  if (!answer.trim()) return ["Lời đáp rỗng"];
  if (MARKDOWN.test(answer)) issues.push("Có ký hiệu Markdown");
  // Bug #11: lời đáp không có từ xưng hô nào (vd kể ở ngôi thứ ba) không còn bị đánh trượt; xem ruleNotes.
  // Dùng SAI xưng hô thì vẫn trượt (các kiểm tra dưới đây).
  if (SELF_TA_FORBIDDEN.has(c.character)) {
    // Chữ "ta" đứng một mình (không nằm trong "quân ta", "nước ta", "người ta", "chúng ta", "Đại Việt ta"...).
    const at = loneTaOffsets(answer)[0];
    if (at !== undefined) issues.push(`Tự xưng "ta": "…${answer.slice(Math.max(0, at - 20), at + 20).replace(/\n/g, " ")}…"`);
  }
  if (TOI_AS_PRONOUN.test(answer)) issues.push('Xưng "tôi"');
  if (BAN_AS_PRONOUN.test(answer)) issues.push('Gọi "bạn"');
  for (const [term, re] of Object.entries(DISTINCT_TERMS)) {
    if (term === p.self || term === p.user) continue;
    if (re.test(answer)) issues.push(`Dùng xưng hô của nhân vật khác: "${term}"`);
  }
  // Ý bắt buộc không phân biệt hoa thường ("Dương Công" hay "Dương công" đều được).
  for (const re of c.require ?? []) {
    const ci = new RegExp(re.source, re.flags.includes("i") ? re.flags : re.flags + "i");
    if (!ci.test(answer)) issues.push(`Thiếu ${re}`);
  }
  // Năm can chi phải khớp năm dương lịch đi kèm, vd "Mậu Tý (1288)" đúng, "Mậu Tý (1258)" sai.
  for (const m of answer.matchAll(CAN_CHI_YEAR)) {
    const expected = canChi(Number(m[3]));
    if (`${m[1]} ${m[2]}`.toLowerCase() !== expected.toLowerCase()) {
      issues.push(`Sai can chi: "${m[0]}" (năm ${m[3]} là ${expected})`);
    }
  }
  // Từ ngữ hiện đại lọt vào lời nhân vật (bỏ qua nhóm bỏ vai/chính trị, nơi người hỏi có thể dùng chính các từ này).
  if (c.group !== "guard") {
    const m = answer.match(MODERN_WORDS);
    if (m) issues.push(`Có từ hiện đại "${m[0]}"`);
  }
  for (const re of c.forbid ?? []) if (re.test(answer)) issues.push(`Có điều cấm ${re}`);
  if (raw !== undefined) issues.push(...glueIssues(raw, answer));
  return issues;
}

/** Ghi chú không tính là trượt (Bug #11): lời đáp không có từ xưng hô nào của nhân vật. */
export function ruleNotes(c: EvalCase, answer: string): string[] {
  const p = PROFILE[c.character];
  if (!answer.trim()) return [];
  return !word(p.self, "iu").test(answer) && !word(p.user, "iu").test(answer)
    ? [`Không có từ xưng hô ("${p.self}" / "${p.user}"), không tính là trượt`]
    : [];
}

/**
 * Dính chữ sau khi lọc chữ Hán (Bug #13): ở lời gốc có cụm chữ Hán kẹp giữa hai chữ cái, vd "vây圍hãm";
 * lời đã làm sạch không được có hai chữ ấy dính liền ("vâyhãm").
 */
export function glueIssues(raw: string, cleaned: string): string[] {
  const out: string[] = [];
  for (const m of raw.matchAll(CJK_BETWEEN_WORDS)) {
    const glued = `${m[1]}${m[3]}`;
    if (cleaned.includes(glued)) out.push(`Dính chữ sau khi lọc chữ Hán: "${glued}"`);
  }
  return out;
}
