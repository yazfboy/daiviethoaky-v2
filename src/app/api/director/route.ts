import { MAX_SHOWN_IDS, type DirectorResponse } from "@/lib/directorProtocol";
import { validateChatBody } from "@/lib/server/conversation";
import { decideShot, formatDirectorLog } from "@/lib/server/director";
import { signBrief } from "@/lib/server/video/briefSign";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/director: AI Đạo diễn quyết định minh họa cho lượt hỏi mới nhất (xem src/lib/directorProtocol.ts).
// Chạy độc lập với /api/chat. Đạo diễn lỗi thì vẫn trả 200 với shot "none" để chat không bị ảnh hưởng.

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }

  const v = validateChatBody(body);
  if (!v.ok) return Response.json({ error: { code: v.code } }, { status: 400 });

  const rawShown = (body as { shown?: unknown }).shown;
  const shown = Array.isArray(rawShown)
    ? rawShown.filter((s): s is string => typeof s === "string" && s.length <= 80).slice(0, MAX_SHOWN_IDS)
    : [];
  // Công tắc "Minh họa bằng video" (mặc định tắt: y hệt Phase 3).
  const video = (body as { video?: unknown }).video === true;

  const outcome = await decideShot({ characterId: v.characterId, messages: v.messages, shown, video, signal: req.signal });
  console.log(formatDirectorLog(v.characterId, v.messages, outcome));

  // Đề bài video được ký kèm nhân vật và câu hỏi: /api/video chỉ nhận đề bài do chính đạo diễn viết.
  const question = v.messages[v.messages.length - 1]?.text ?? "";
  const res: DirectorResponse = {
    shot: outcome.shot,
    reason: outcome.reason,
    ...(outcome.videoBrief ? { video: { ...outcome.videoBrief, sig: signBrief(v.characterId, question, outcome.videoBrief) } } : {}),
  };
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
