import type { ChatTurn } from "@/lib/chatProtocol";
import type { SignedPaintingBrief } from "@/lib/paintingProtocol";

// Giao thức giữa trình duyệt và POST /api/director (AI Đạo diễn), dùng chung hai phía.
//
// Request:  { characterId, messages, shown? }
//   - characterId, messages: giống hệt body gửi /api/chat (lượt cuối là câu hỏi mới của người dùng).
//   - shown: mã các ảnh đã hiện trong cuộc trò chuyện này, để đạo diễn không lặp lại ảnh.
// Response: HTTP 200, JSON { shot, reason, painting? }. Đạo diễn lỗi / hết hạn mức / tắt thì vẫn 200 với shot "none":
//   minh họa không bao giờ được làm phiền cuộc trò chuyện.
//   - painting: chỉ có khi PAINTING_ENABLED bật, kho KHÔNG có chủ đề ảnh phù hợp và câu hỏi đáng vẽ tranh cổ phong:
//     đề bài vẽ kèm chữ ký sig của server để trình duyệt gửi sang /api/painting.
//   HTTP 400 chỉ khi body sai.

export interface DirectorRequestBody {
  characterId: string;
  messages: ChatTurn[];
  shown?: string[];
}

export type Shot = { kind: "none" } | { kind: "image"; topicId: string; mediaId: string };

export interface DirectorResponse {
  shot: Shot;
  reason: string;
  painting?: SignedPaintingBrief;
}

/** Giới hạn số mã ảnh "đã hiện" nhận từ trình duyệt. */
export const MAX_SHOWN_IDS = 200;
