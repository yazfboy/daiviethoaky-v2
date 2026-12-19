import { getCharacter } from "@/lib/characters";
import { MAX_QUESTION_CHARS, paintingTimeoutMs, sanitizePaintingBrief, type PaintingResponse } from "@/lib/paintingProtocol";
import { verifyPaintingBrief } from "@/lib/server/painting/briefSign";
import { formatPaintingLog, generatePainting } from "@/lib/server/painting/pipeline";
import { requireAiUser, rateLimit } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/painting: vẽ tranh cổ phong dự phòng từ đề bài do AI Đạo diễn viết và server đã ký (Phase 5).
// Chạy độc lập với /api/chat và /api/director. Lỗi / tắt / trượt kiểm định thì vẫn trả 200 với painting: null.

export async function POST(req: Request): Promise<Response> {
  // Phase 12: phải đăng nhập (chỉ kiểm chữ ký cookie, không đợi CSDL).
  const who = requireAiUser(req);
  if (who instanceof Response) return who;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const b = (body ?? {}) as { characterId?: unknown; question?: unknown; brief?: unknown; sig?: unknown; budgetMs?: unknown };
  const character = typeof b.characterId === "string" ? getCharacter(b.characterId) : undefined;
  if (!character || !character.available) return Response.json({ error: { code: "CHARACTER_UNAVAILABLE" } }, { status: 400 });
  const brief = sanitizePaintingBrief(b.brief);
  if (!brief) return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  const question = typeof b.question === "string" ? b.question.trim().slice(0, MAX_QUESTION_CHARS) : "";
  const sig = b.sig ?? (b.brief as { sig?: unknown } | null)?.sig;
  if (!verifyPaintingBrief(character.id, question, brief, sig)) {
    return Response.json({ error: { code: "BAD_SIGNATURE" } }, { status: 400 });
  }
  const limited = rateLimit(req, "painting", who.uid);
  if (limited) return limited;

  const outcome = await generatePainting({
    characterId: character.id,
    question,
    brief,
    signal: req.signal,
    overallTimeoutMs: paintingTimeoutMs(b.budgetMs),
  });
  console.log(formatPaintingLog(character.id, brief, outcome));

  const res: PaintingResponse = { painting: outcome.painting, reason: outcome.reason };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
