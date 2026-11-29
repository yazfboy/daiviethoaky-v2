import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { VideoBrief } from "@/lib/videoProtocol";

// KÝ ĐỀ BÀI TÌM VIDEO. Đề bài do AI Đạo diễn viết (/api/director) rồi đi qua trình duyệt sang /api/video, nên server
// ký đề bài kèm nhân vật và câu hỏi. /api/video chỉ nhận đề bài có chữ ký đúng:
// - không ai gửi đề bài tùy ý để tiêu hạn mức Gemini (mỗi lần xem video ~50 nghìn token);
// - không ai ghi một video sai vào bộ nhớ đệm dưới mã chủ đề của kho (khóa đệm dùng chung cho mọi người dùng).
// Khóa ký lấy từ VIDEO_BRIEF_SECRET, nếu không có thì băm từ GEMINI_API_KEYS (không lộ khóa vì chỉ dùng làm khóa HMAC),
// nếu không có nữa thì sinh ngẫu nhiên cho tiến trình.

const globalForSecret = globalThis as unknown as { __dvhkBriefSecret?: Buffer };

function secret(): Buffer {
  if (!globalForSecret.__dvhkBriefSecret) {
    const material = process.env.VIDEO_BRIEF_SECRET?.trim() || process.env.GEMINI_API_KEYS?.trim() || randomBytes(32).toString("hex");
    globalForSecret.__dvhkBriefSecret = createHash("sha256").update(`dvhk-video-brief|${material}`).digest();
  }
  return globalForSecret.__dvhkBriefSecret;
}

function payload(characterId: string, question: string, brief: VideoBrief): string {
  return JSON.stringify([characterId, question, brief.query, brief.years, brief.avoid, brief.focus ?? [], brief.topicId ?? ""]);
}

export function signBrief(characterId: string, question: string, brief: VideoBrief): string {
  return createHmac("sha256", secret()).update(payload(characterId, question, brief)).digest("base64url");
}

export function verifyBrief(characterId: string, question: string, brief: VideoBrief, sig: unknown): boolean {
  if (typeof sig !== "string" || sig.length > 100) return false;
  const expected = Buffer.from(signBrief(characterId, question, brief));
  const got = Buffer.from(sig);
  return got.length === expected.length && timingSafeEqual(got, expected);
}
