import type { VideoClip } from "@/lib/media/types";
import { hasPhrase, syllables } from "@/lib/media/videoText";

// Giao thức giữa trình duyệt và POST /api/video (tìm và cắt đoạn video lúc người dùng hỏi), dùng chung hai phía.
//
// Luồng: /api/director (công tắc video bật) trả thêm "đề bài tìm video" (VideoBrief) trong cùng lượt gọi AI đạo diễn
// → trình duyệt gửi đề bài sang /api/video → server tìm trong chỉ mục kênh chính chủ, cho AI xem video để cắt
// đoạn 15–90 giây, kiểm định đoạn cắt, rồi trả đoạn video (hoặc null).
// Request:  { characterId, question, brief, sig }   (sig: chữ ký server đặt lên đề bài ở /api/director)
// Response: HTTP 200, JSON { clip, reason }. Không tìm được hoặc lỗi thì clip = null (minh họa không bao giờ
//           làm phiền cuộc trò chuyện). HTTP 400 khi body sai hoặc chữ ký không đúng.

/** Đề bài tìm video, do AI Đạo diễn viết trong lượt gọi sẵn có (không thêm lượt gọi AI). */
export interface VideoBrief {
  /** Vài từ tiếng Việt có dấu để tìm phim tài liệu: tên riêng chính và sự kiện. */
  query: string;
  /** Các năm chính của sự kiện (vd ["938"]); không rõ thì rỗng. */
  years: string[];
  /** Từ khóa của sự kiện dễ nhầm cần tránh (vd hỏi trận 938 thì ["1288", "quân Nguyên"]). */
  avoid: string[];
  /**
   * Trọng tâm câu hỏi: 1–3 cụm gọi đúng nơi, sự kiện, người hay tác phẩm được hỏi (vd ["Hịch tướng sĩ"]). Đoạn cắt
   * phải nhắc tới ít nhất một cụm (luật cứng sau kiểm định), để không nhận đoạn chỉ cùng thời kỳ mà nói việc khác.
   */
  focus?: string[];
  /** Mã chủ đề trong kho ảnh nếu câu hỏi khớp một chủ đề: dùng làm khóa bộ nhớ đệm ổn định. */
  topicId?: string;
}

/** Đề bài kèm chữ ký của server (trả về từ /api/director). */
export type SignedVideoBrief = VideoBrief & { sig: string };

export interface VideoRequestBody {
  characterId: string;
  /** Câu hỏi mới nhất của người dùng, để bước cắt hiểu đúng ý. */
  question: string;
  brief: VideoBrief;
  sig: string;
  /** Thời gian (ms) còn lại tới hạn VIDEO_DEADLINE_MS của lượt; server chỉ tìm trong khoảng này (tối đa MAX_SEARCH_MS). */
  budgetMs?: number;
}

export interface VideoResponse {
  clip: VideoClip | null;
  reason: string;
}

export const MAX_QUESTION_CHARS = 1000;

/** Video phải hiện chậm nhất 50 giây kể từ lúc người dùng gửi câu hỏi; quá hạn thì bỏ, giữ ảnh. */
export const VIDEO_DEADLINE_MS = 50_000;
/** Thời gian tối đa server tìm và cắt video cho một lượt. */
export const MAX_SEARCH_MS = 45_000;

/** Thời gian server được dùng cho lượt tìm: phần còn lại của hạn trừ 1,5 giây cho đường truyền, trong 5–45 giây. */
export function searchTimeoutMs(budgetMs: unknown): number {
  const budget = typeof budgetMs === "number" && Number.isFinite(budgetMs) ? budgetMs : MAX_SEARCH_MS;
  return Math.round(Math.min(MAX_SEARCH_MS, Math.max(5_000, budget - 1_500)));
}

function cleanList(v: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== "string") continue;
    const t = x.replace(/\s+/g, " ").trim().slice(0, maxLen);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Kiểm đề bài (từ AI hoặc từ trình duyệt gửi lên); thiếu từ khóa tìm thì null.
 * Bỏ các từ khóa "cần tránh" có ngay trong từ khóa tìm (AI đôi khi ghi nhầm đối thủ của chính sự kiện vào đây,
 * vd hỏi trận Ngọc Hồi mà ghi tránh "quân Thanh"), nếu không bước kiểm định sẽ loại cả đoạn đúng.
 */
export function sanitizeBrief(raw: unknown): VideoBrief | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const query = typeof r.query === "string" ? r.query.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (query.length < 3) return null;
  const foldedQuery = syllables(query).join(" ");
  const focus = cleanList(r.focus, 3, 60);
  const topicId = typeof r.topicId === "string" && /^[a-z0-9-]{2,40}$/.test(r.topicId) ? r.topicId : undefined;
  return {
    query,
    years: cleanList(r.years, 4, 12).filter((y) => /^\d{2,4}$/.test(y)),
    avoid: cleanList(r.avoid, 6, 40).filter((a) => !hasPhrase(foldedQuery, a)),
    ...(focus.length ? { focus } : {}),
    ...(topicId ? { topicId } : {}),
  };
}
