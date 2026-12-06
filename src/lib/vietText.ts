// Hàm xử lý chữ tiếng Việt dùng chung (thuần TypeScript, không gọi mạng, không gọi AI).
// Tách từ phần video (Phase 4) khi gỡ video ở Phase 8; tranh AI và sa bàn dùng lại, giữ nguyên cách tính.

/** Bỏ dấu, đ → d, chữ thường để so khớp không phụ thuộc cách gõ. */
export function foldVi(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Âm tiết đã bỏ dấu, theo thứ tự xuất hiện (giữ số, vd năm "938"). */
export function syllables(s: string): string[] {
  return foldVi(s)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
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
