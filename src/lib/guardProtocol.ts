// Giao thức chung giữa trình duyệt và server cho bước xác nhận 18+ và giới hạn tần suất (Phase 7).

/** Cookie ghi nhớ người dùng đã đọc thông báo và xác nhận đủ 18 tuổi (trình duyệt đọc được, giữ 1 năm). */
export const CONSENT_COOKIE = "dvhk_18";
/** Cookie mã phiên ngẫu nhiên để đếm giới hạn tần suất (HttpOnly, do POST /api/consent đặt). */
export const SESSION_COOKIE = "dvhk_sid";
export const CONSENT_MAX_AGE_SEC = 365 * 24 * 3600;

/** Các luồng có giới hạn tần suất. */
export type RateFlow = "chat" | "director" | "video" | "painting";

/** Thân phản hồi HTTP 429 (kèm header Retry-After). */
export interface RateLimitedBody {
  error: { code: "RATE_LIMITED"; flow: RateFlow; retryAfterSec: number };
}

/** "42 giây", "6 phút", "1 giờ": thời gian chờ đọc tự nhiên. */
export function waitText(sec: number): string {
  const s = Math.max(1, Math.ceil(sec));
  if (s < 60) return `${s} giây`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} phút`;
  return `${Math.ceil(m / 60)} giờ`;
}

/** Lời báo khi vượt giới hạn, theo luồng. `sec`: số giây còn phải chờ. */
export function rateLimitMessage(flow: RateFlow, sec: number): string {
  const w = waitText(sec);
  switch (flow) {
    case "chat":
      return `Bạn gửi hơi dồn, máy chủ cần nghỉ một nhịp. Khoảng ${w} nữa gửi tiếp được.`;
    case "director":
      return `Lượt này không có minh họa vì câu hỏi đến liền nhau. Chừng ${w} nữa sẽ có lại.`;
    case "video":
      return `Đã tìm video nhiều lần trong ít phút. Khoảng ${w} nữa video có lại, trong lúc chờ minh họa dùng ảnh tư liệu.`;
    case "painting":
      return `Tranh AI tạm nghỉ, khoảng ${w} nữa mới vẽ tiếp.`;
  }
}
