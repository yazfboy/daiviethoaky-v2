import type { PaintingRef } from "@/lib/media/types";
import { lacksDiacritics, syllables } from "@/lib/vietText";

// Giao thức giữa trình duyệt và POST /api/painting (vẽ tranh cổ phong dự phòng, Phase 5), dùng chung hai phía.
//
// Luồng: /api/director (khi kho không có ảnh và PAINTING_ENABLED bật) trả thêm "đề bài vẽ" (PaintingBrief) trong cùng
// lượt gọi AI đạo diễn → trình duyệt gửi đề bài kèm chữ ký sang /api/painting → server tra bộ nhớ đệm theo chủ đề/cảnh;
// chưa có thì vẽ bằng Cloudflare Workers AI (1 lần) + kiểm định bằng Gemini Vision (1 lần), lưu đĩa và trả { painting }.
// Request:  { characterId, question, brief, sig, budgetMs? }
// Response: HTTP 200, JSON { painting, reason }. Lỗi / tắt / trượt kiểm định thì painting = null (không báo lỗi vào chat).
// HTTP 400 chỉ khi body sai hoặc chữ ký không đúng.

/** Đề bài vẽ tranh AI, do AI Đạo diễn viết trong lượt gọi sẵn có (không thêm lượt gọi AI). */
export interface PaintingBrief {
  /** Mã chủ đề ngắn chuẩn hóa (vd "hich-tuong-si", "hoi-nghi-dien-hong") để gom bộ nhớ đệm khi hỏi lại cùng chủ đề. */
  subjectKey: string;
  /** Mô tả cảnh ngắn bằng tiếng Anh (chỉ mô tả hình ảnh tích cực: cảnh rộng, kiến trúc, đồ vật, đoàn quân từ xa). */
  scene: string;
  /** Chú thích tiếng Việt đủ dấu mô tả cảnh để hiện dưới tranh. */
  caption: string;
}

/** Đề bài vẽ kèm chữ ký HMAC của server (trả về từ /api/director). */
export type SignedPaintingBrief = PaintingBrief & { sig: string };

export interface PaintingRequestBody {
  characterId: string;
  question: string;
  brief: PaintingBrief;
  sig: string;
  /** Thời gian (ms) còn lại tới hạn PAINTING_DEADLINE_MS của lượt. */
  budgetMs?: number;
}

export interface PaintingResponse {
  painting: PaintingRef | null;
  reason: string;
}

/** Độ dài tối đa của câu hỏi gửi kèm đề bài (trước ở giao thức video, chuyển sang đây khi gỡ video ở Phase 8). */
export const MAX_QUESTION_CHARS = 1000;

/** Tranh hiện chậm nhất 30 giây kể từ lúc gửi câu hỏi (AC1). */
export const PAINTING_DEADLINE_MS = 30_000;
/** Thời gian tối đa server vẽ và kiểm tranh cho một lượt. */
export const MAX_PAINTING_MS = 27_000;

/** Thời gian server được dùng cho lượt vẽ: phần còn lại của hạn trừ 1 giây cho đường truyền, trong 4–27 giây. */
export function paintingTimeoutMs(budgetMs: unknown): number {
  const budget = typeof budgetMs === "number" && Number.isFinite(budgetMs) ? budgetMs : MAX_PAINTING_MS;
  return Math.round(Math.min(MAX_PAINTING_MS, Math.max(4_000, budget - 1_000)));
}

/** Chuẩn hóa khóa chủ đề thành slug ASCII gọn (vd "Hịch Tướng Sĩ!" → "hich-tuong-si"). */
export function normalizeSubjectKey(raw: string): string {
  return syllables(raw).slice(0, 8).join("-").slice(0, 64);
}

/** Kiểm đề bài vẽ (từ AI hoặc trình duyệt gửi lên); thiếu cảnh hoặc chú thích mất dấu thì null. */
export function sanitizePaintingBrief(raw: unknown): PaintingBrief | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const scene = typeof r.scene === "string" ? r.scene.replace(/\s+/g, " ").trim().slice(0, 320) : "";
  const caption = typeof r.caption === "string" ? r.caption.replace(/\s+/g, " ").trim().slice(0, 220) : "";
  if (scene.length < 10 || caption.length < 6 || lacksDiacritics(caption)) return null;
  const rawKey = typeof r.subjectKey === "string" ? r.subjectKey : "";
  const subjectKey = normalizeSubjectKey(rawKey) || normalizeSubjectKey(caption) || normalizeSubjectKey(scene);
  if (subjectKey.length < 2) return null;
  return { subjectKey, scene, caption };
}
