import { getCharacter } from "@/lib/characters";
import { MAX_QUESTION_CHARS, sanitizeBrief, searchTimeoutMs, type VideoResponse } from "@/lib/videoProtocol";
import { verifyBrief } from "@/lib/server/video/briefSign";
import { findVideoClip, formatVideoLog } from "@/lib/server/video/pipeline";
import { consentRequired, hasConsent, rateLimit } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/video: tìm và cắt đoạn video cho đề bài do AI Đạo diễn viết và server đã ký (xem src/lib/videoProtocol.ts).
// Chạy độc lập với /api/chat và /api/director. Không tìm được hoặc lỗi thì vẫn 200 với clip null.

export async function POST(req: Request): Promise<Response> {
  if (!hasConsent(req)) return consentRequired();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const b = (body ?? {}) as { characterId?: unknown; question?: unknown; brief?: unknown; sig?: unknown; budgetMs?: unknown };
  const character = typeof b.characterId === "string" ? getCharacter(b.characterId) : undefined;
  if (!character || !character.available) return Response.json({ error: { code: "CHARACTER_UNAVAILABLE" } }, { status: 400 });
  const brief = sanitizeBrief(b.brief);
  if (!brief) return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  // Cắt khoảng trắng như /api/director (validateChatBody) để chữ ký khớp.
  const question = typeof b.question === "string" ? b.question.trim().slice(0, MAX_QUESTION_CHARS) : "";
  // Chỉ nhận đề bài do chính đạo diễn viết (chữ ký trả về từ /api/director).
  const sig = b.sig ?? (b.brief as { sig?: unknown } | null)?.sig;
  if (!verifyBrief(character.id, question, brief, sig)) return Response.json({ error: { code: "BAD_SIGNATURE" } }, { status: 400 });
  const limited = rateLimit(req, "video");
  if (limited) return limited;

  // Tìm trong phần thời gian còn lại tới hạn 50 giây của lượt (trình duyệt gửi kèm), tối đa 45 giây.
  const outcome = await findVideoClip({
    characterId: character.id,
    question,
    brief,
    signal: req.signal,
    overallTimeoutMs: searchTimeoutMs(b.budgetMs),
  });
  console.log(formatVideoLog(character.id, question, brief, outcome));

  const res: VideoResponse = { clip: outcome.clip, reason: outcome.reason };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
