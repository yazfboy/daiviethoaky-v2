// Giao thức chung giữa trình duyệt và server cho giới hạn tần suất (Phase 7).
// Phase 12: bước xác nhận 18+ chuyển sang tài khoản (xem authProtocol.ts); cookie dvhk_18, dvhk_sid cũ không dùng nữa.

/** Các luồng có giới hạn tần suất. login, account, feedback, history: Phase 12. */
export type RateFlow = "chat" | "director" | "painting" | "tts" | "login" | "account" | "feedback" | "history";

/** Thân phản hồi HTTP 401 khi gọi API cần đăng nhập mà không có phiên hợp lệ (Phase 12). */
export interface AuthRequiredBody {
  error: { code: "AUTH_REQUIRED" };
}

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
    case "painting":
      return `Tranh AI tạm nghỉ, khoảng ${w} nữa mới vẽ tiếp.`;
    case "tts":
      return "Giọng đọc tạm nghỉ.";
    case "login":
      return `Bạn đăng nhập hơi nhiều lần liền. Khoảng ${w} nữa thử lại nhé.`;
    case "history":
    case "account":
      return `Thao tác hơi dồn. Khoảng ${w} nữa thử lại nhé.`;
    case "feedback":
      return `Bạn vừa gửi khá nhiều góp ý liền nhau. Khoảng ${w} nữa gửi tiếp được.`;
  }
}
