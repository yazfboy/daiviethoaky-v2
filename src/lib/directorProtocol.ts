import type { ChatTurn } from "@/lib/chatProtocol";
import type { SignedPaintingBrief } from "@/lib/paintingProtocol";

// Giao thức giữa trình duyệt và POST /api/director (AI Đạo diễn), dùng chung hai phía.
//
// Request:  { characterId, messages, shown?, open? }
//   - characterId, messages: giống hệt body gửi /api/chat (lượt cuối là câu hỏi mới của người dùng).
//   - shown: mã các ảnh đã hiện trong cuộc trò chuyện này, để đạo diễn không lặp lại ảnh.
//   - open: sa bàn đang mở ở khung minh họa, dạng "<trận>/<giai đoạn>" (Phase 8), để câu hỏi nối tiếp
//     ("rồi sao nữa") chọn được giai đoạn kế.
// Response: HTTP 200, JSON { shot, reason, painting? }. Đạo diễn lỗi / hết hạn mức / tắt thì vẫn 200 với shot "none":
//   minh họa không bao giờ được làm phiền cuộc trò chuyện.
//   - shot "sa-ban" (Phase 8): sa bàn trận và giai đoạn đang kể; fallbackMediaId là ảnh của cùng trận để hiện thay khi
//     trình duyệt không tải được sa bàn. Có sa bàn thì không có ảnh và không có đề bài vẽ tranh.
//   - painting: chỉ có khi PAINTING_ENABLED bật, kho KHÔNG có chủ đề ảnh phù hợp và câu hỏi đáng vẽ tranh cổ phong:
//     đề bài vẽ kèm chữ ký sig của server để trình duyệt gửi sang /api/painting.
//   HTTP 400 chỉ khi body sai.

export interface DirectorRequestBody {
  characterId: string;
  messages: ChatTurn[];
  shown?: string[];
  open?: string;
}

export type Shot =
  | { kind: "none" }
  | { kind: "image"; topicId: string; mediaId: string }
  | { kind: "sa-ban"; battle: string; stage: string; fallbackMediaId?: string };

export interface DirectorResponse {
  shot: Shot;
  reason: string;
  painting?: SignedPaintingBrief;
}

/** Giới hạn số mã ảnh "đã hiện" nhận từ trình duyệt. */
export const MAX_SHOWN_IDS = 200;
