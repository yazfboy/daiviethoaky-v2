import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { PaintingBrief } from "@/lib/paintingProtocol";

// KÝ ĐỀ BÀI VẼ TRANH AI (Phase 5).
// Đề bài do AI Đạo diễn viết (/api/director) đi qua trình duyệt sang /api/painting, nên server ký đề bài kèm nhân vật
// và câu hỏi. /api/painting chỉ nhận đề bài có chữ ký hợp lệ:
// - không ai gửi prompt tùy ý để đốt quota Cloudflare Workers AI / Gemini;
// - không ai ghi tranh sai vào bộ nhớ đệm dùng chung.

const globalForSecret = globalThis as unknown as { __dvhkPaintingBriefSecret?: Buffer };

function secret(): Buffer {
  if (!globalForSecret.__dvhkPaintingBriefSecret) {
    const material =
      process.env.PAINTING_BRIEF_SECRET?.trim() ||
      process.env.VIDEO_BRIEF_SECRET?.trim() ||
      process.env.GEMINI_API_KEYS?.trim() ||
      randomBytes(32).toString("hex");
    globalForSecret.__dvhkPaintingBriefSecret = createHash("sha256").update(`dvhk-painting-brief|${material}`).digest();
  }
  return globalForSecret.__dvhkPaintingBriefSecret;
}

function payload(characterId: string, question: string, brief: PaintingBrief): string {
  return JSON.stringify([characterId, question, brief.subjectKey, brief.scene, brief.caption]);
}

export function signPaintingBrief(characterId: string, question: string, brief: PaintingBrief): string {
  return createHmac("sha256", secret()).update(payload(characterId, question, brief)).digest("base64url");
}

export function verifyPaintingBrief(characterId: string, question: string, brief: PaintingBrief, sig: unknown): boolean {
  if (typeof sig !== "string" || sig.length > 100) return false;
  const expected = Buffer.from(signPaintingBrief(characterId, question, brief));
  const got = Buffer.from(sig);
  return got.length === expected.length && timingSafeEqual(got, expected);
}
