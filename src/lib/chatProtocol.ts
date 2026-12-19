// Giao thức giữa trình duyệt và POST /api/chat (dùng chung hai phía).
//
// Request:  { characterId, messages: [{ role: "user" | "model", text }] }
//           (không gồm lời chào mở đầu; server tự chèn lời chào vào đầu lịch sử)
// Response thành công: HTTP 200, Content-Type application/x-ndjson, mỗi dòng một sự kiện:
//   {"type":"delta","text":"..."}   một đoạn chữ mới
//   {"type":"done"}                 trả lời xong
//   {"type":"error","code":"..."}   lỗi giữa chừng
//   Nếu luồng kết thúc mà không có "done" thì coi là mất kết nối.
// Response lỗi trước khi có chữ đầu: HTTP 4xx/5xx, JSON { error: { code } }.

export type ChatRole = "user" | "model";

export interface ChatTurn {
  role: ChatRole;
  text: string;
}

export interface ChatRequestBody {
  characterId: string;
  messages: ChatTurn[];
}

export type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; code: ChatErrorCode };

export type ChatErrorCode =
  | "BAD_REQUEST" // dữ liệu gửi lên sai
  | "CHARACTER_UNAVAILABLE" // nhân vật chưa mở
  | "NOT_CONFIGURED" // server chưa có khóa API
  | "AUTH" // mọi khóa đều bị từ chối (sai / hết hạn)
  | "QUOTA" // mọi khóa đều hết hạn mức
  | "TIMEOUT" // AI không phản hồi kịp
  | "UPSTREAM_UNREACHABLE" // server không kết nối được tới dịch vụ AI
  | "UPSTREAM_ERROR" // dịch vụ AI lỗi khác
  | "EMPTY" // AI không trả về chữ nào
  | "INTERRUPTED" // đang trả lời thì đứt
  | "CONSENT_REQUIRED" // Phase 7 (chưa xác nhận 18+); Phase 12 không còn trả mã này, giữ để đọc mã cũ
  | "AUTH_REQUIRED" // chưa đăng nhập hoặc phiên đã hết (HTTP 401, Phase 12)
  | "RATE_LIMITED" // vượt giới hạn tần suất (HTTP 429, kèm retryAfterSec)
  | "NETWORK" // trình duyệt không gọi được server (chỉ dùng phía client)
  | "SERVER_DOWN" // máy chủ đang khởi động lại / chưa thức dậy (chỉ dùng phía client)
  | "OFFLINE"; // trình duyệt mất mạng (chỉ dùng phía client)

const MESSAGES: Record<ChatErrorCode, string> = {
  BAD_REQUEST: "Máy chủ không đọc được câu hỏi vừa gửi. Bấm Gửi lại để thử lần nữa.",
  CHARACTER_UNAVAILABLE: "Nhân vật này chưa mở để trò chuyện.",
  NOT_CONFIGURED: "Máy chủ chưa sẵn sàng để trò chuyện. Mong bạn quay lại sau ít phút.",
  AUTH: "Dịch vụ AI đang từ chối kết nối của máy chủ. Mong bạn thử lại sau ít phút.",
  QUOTA: "Các khóa AI đã dùng hết hạn mức tạm thời. Đợi vài phút rồi gửi lại.",
  TIMEOUT: "Dịch vụ AI trả lời quá chậm nên câu này bị bỏ dở. Bấm Gửi lại để thử lần nữa.",
  UPSTREAM_UNREACHABLE: "Máy chủ tạm thời không gọi được dịch vụ AI. Đợi một lát rồi bấm Gửi lại.",
  UPSTREAM_ERROR: "Dịch vụ AI đang trục trặc. Đợi một lát rồi gửi lại.",
  // {speaker}: danh xưng nhân vật đang trò chuyện (vd "Hoàng đế Quang Trung"); không có thì dùng "Nhân vật".
  EMPTY: "{speaker} chưa trả lời được câu này. Gửi lại, hoặc hỏi theo cách khác.",
  INTERRUPTED: "Kết nối bị ngắt khi {speaker} đang trả lời. Bấm Gửi lại để hỏi lại câu này.",
  NETWORK: "Không kết nối được tới máy chủ. Kiểm tra mạng rồi gửi lại.",
  CONSENT_REQUIRED: "Bạn cần đọc và xác nhận thông báo trước khi trò chuyện.",
  AUTH_REQUIRED: "Phiên đăng nhập đã hết. Bạn đăng nhập lại để trò chuyện tiếp nhé.",
  RATE_LIMITED: "Bạn gửi hơi dồn, máy chủ cần nghỉ một nhịp. Đợi chừng một phút rồi gửi tiếp.",
  SERVER_DOWN: "Máy chủ đang khởi động lại, thường mất chừng một phút. Trang sẽ báo khi sẵn sàng.",
  OFFLINE: "Máy bạn đang mất mạng. Có mạng lại thì bấm Gửi lại.",
};

/** Thông báo lỗi tiếng Việt. `speaker`: danh xưng nhân vật đang mở, để không gọi nhầm người. */
export function errorMessage(code: string, speaker?: string): string {
  const template = MESSAGES[code as ChatErrorCode] ?? MESSAGES.UPSTREAM_ERROR;
  const name = speaker?.trim();
  return template
    .replace(/^\{speaker\}/, name || "Nhân vật")
    .replace(/\{speaker\}/g, name || "nhân vật");
}
