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
  | "NETWORK"; // trình duyệt không gọi được server (chỉ dùng phía client)

const MESSAGES: Record<ChatErrorCode, string> = {
  BAD_REQUEST: "Máy chủ không đọc được câu hỏi vừa gửi. Bấm Gửi lại để thử lần nữa.",
  CHARACTER_UNAVAILABLE: "Nhân vật này chưa mở để trò chuyện.",
  NOT_CONFIGURED: "Máy chủ chưa có khóa AI. Điền khóa vào file .env rồi khởi động lại máy chủ.",
  AUTH: "Dịch vụ AI không nhận khóa truy cập, có thể khóa sai hoặc đã hết hạn. Kiểm tra khóa trong .env rồi gửi lại.",
  QUOTA: "Các khóa AI đã dùng hết hạn mức tạm thời. Đợi vài phút rồi gửi lại.",
  TIMEOUT: "Dịch vụ AI trả lời quá chậm nên câu này bị bỏ dở. Bấm Gửi lại để thử lần nữa.",
  UPSTREAM_UNREACHABLE: "Máy chủ không kết nối được tới dịch vụ AI. Kiểm tra mạng của máy chủ rồi gửi lại.",
  UPSTREAM_ERROR: "Dịch vụ AI đang trục trặc. Đợi một lát rồi gửi lại.",
  // {speaker}: danh xưng nhân vật đang trò chuyện (vd "Hoàng đế Quang Trung"); không có thì dùng "Nhân vật".
  EMPTY: "{speaker} chưa trả lời được câu này. Gửi lại, hoặc hỏi theo cách khác.",
  INTERRUPTED: "Kết nối bị ngắt khi {speaker} đang trả lời. Bấm Gửi lại để hỏi lại câu này.",
  NETWORK: "Không kết nối được tới máy chủ. Kiểm tra mạng rồi gửi lại.",
};

/** Thông báo lỗi tiếng Việt. `speaker`: danh xưng nhân vật đang mở, để không gọi nhầm người. */
export function errorMessage(code: string, speaker?: string): string {
  const template = MESSAGES[code as ChatErrorCode] ?? MESSAGES.UPSTREAM_ERROR;
  const name = speaker?.trim();
  return template
    .replace(/^\{speaker\}/, name || "Nhân vật")
    .replace(/\{speaker\}/g, name || "nhân vật");
}
