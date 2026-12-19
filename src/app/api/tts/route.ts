import { getCharacter } from "@/lib/characters";
import { requireAiUser, logExcerpt, rateLimit } from "@/lib/server/requestGuard";
import { openTtsStream, TtsUnavailableError } from "@/lib/server/tts";
import { normalizeForTts } from "@/lib/ttsNormalize";
import { TTS_MAX_CHARS, TTS_SAMPLE_RATE } from "@/lib/ttsProtocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  // Phase 12: phải đăng nhập (chỉ kiểm chữ ký cookie, không đợi CSDL).
  const who = requireAiUser(req);
  if (who instanceof Response) return who;
  const limited = rateLimit(req, "tts", who.uid);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { code: "INVALID_REQUEST" } }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const rawId = typeof (body as { characterId?: unknown })?.characterId === "string" ? (body as { characterId: string }).characterId : "";
  const rawText = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text : "";
  const character = getCharacter(rawId);
  if (!character || !character.available) {
    return Response.json({ error: { code: "INVALID_REQUEST" } }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const normalized = normalizeForTts(rawText, character.id);
  if (!normalized || normalized.length > TTS_MAX_CHARS) {
    return Response.json({ error: { code: "INVALID_REQUEST" } }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const t0 = performance.now();
  try {
    const opened = await openTtsStream(normalized, { signal: req.signal });
    const firstMs = Math.round(performance.now() - t0);
    console.info(
      `[tts] ${character.id} | ${opened.model} #${opened.keyIndex} | ${normalized.length}kt | ${firstMs}ms | "${logExcerpt(normalized, 36)}"`,
    );

    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of opened.chunks) {
            if (req.signal.aborted) break;
            controller.enqueue(chunk);
          }
          controller.close();
        } catch (err) {
          if (!req.signal.aborted) {
            console.warn("[tts] luồng âm thanh ngắt giữa chừng:", err instanceof Error ? err.message : String(err));
          }
          try {
            controller.close();
          } catch {
            // bỏ qua nếu luồng đã đóng
          }
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": `audio/pcm; rate=${TTS_SAMPLE_RATE}; channels=1`,
        "X-Tts-Sample-Rate": String(opened.sampleRate),
        "Cache-Control": "no-store, no-transform",
      },
    });
  } catch (err) {
    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    const status = err instanceof TtsUnavailableError && err.reason === "quota" ? 429 : 503;
    console.warn(`[tts] tạm nghỉ (${status}):`, err instanceof Error ? err.message : String(err));
    return Response.json(
      { error: { code: "TTS_UNAVAILABLE" } },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
