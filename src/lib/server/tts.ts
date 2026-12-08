import "server-only";

import { GoogleGenAI } from "@google/genai";
import { getTtsKeyPool, type KeyFailure, type KeyPool, type PoolKey } from "@/lib/server/keyPool";
import { TTS_SAMPLE_RATE } from "@/lib/ttsProtocol";

// Dịch vụ giọng đọc phía server (Phase 10): gọi Google Gemini TTS qua SDK chính thức, xoay vòng key pool
// và dự phòng sang model thứ hai (hạn mức Gemini tính theo project + model nên giúp tăng giới hạn miễn phí).
// Khóa API chỉ nằm phía server, không bao giờ gửi ra trình duyệt hay ghi vào log.

export const DEFAULT_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const DEFAULT_TTS_FALLBACK_MODEL = "gemini-3.8-flash-tts";
export const DEFAULT_TTS_VOICE = "Charon";

export function ttsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return !/^(false|0|off|no)$/i.test(env.TTS_ENABLED?.trim() ?? "");
}

export function getTtsModels(env: Record<string, string | undefined> = process.env): string[] {
  const primary = env.TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;
  const fb = env.TTS_FALLBACK_MODEL?.trim();
  const models = [primary];
  if (fb === undefined || fb === "") {
    if (DEFAULT_TTS_FALLBACK_MODEL !== primary) models.push(DEFAULT_TTS_FALLBACK_MODEL);
  } else if (!/^(none|off|false)$/i.test(fb) && fb !== primary) {
    models.push(fb);
  }
  return models;
}

export function getTtsVoice(env: Record<string, string | undefined> = process.env): string {
  return env.TTS_VOICE?.trim() || DEFAULT_TTS_VOICE;
}

export interface TtsChunkFactoryReq {
  model: string;
  voice: string;
  text: string;
  signal?: AbortSignal;
}

/** Factory sinh luồng byte âm thanh (PCM 16-bit 24 kHz mono, hoặc WAV sẽ tự bóc header 44 byte). */
export type TtsStreamFactory = (key: PoolKey, req: TtsChunkFactoryReq) => Promise<AsyncIterable<Uint8Array>>;

const ttsClients = new Map<string, GoogleGenAI>();

function clientFor(apiKey: string): GoogleGenAI {
  let c = ttsClients.get(apiKey);
  if (!c) {
    c = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
    ttsClients.set(apiKey, c);
  }
  return c;
}

function classifyTtsError(err: unknown): KeyFailure | null {
  const msg = String(err instanceof Error ? err.message : err);
  const status = typeof err === "object" && err && "status" in err ? Number((err as { status?: unknown }).status) : 0;
  if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) return "quota";
  if (status === 401 || status === 403 || /\b(401|403)\b|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) {
    return "auth";
  }
  if (status === 503 || status === 500 || status === 502 || /\b(500|502|503|504)\b|UNAVAILABLE|overloaded|DEADLINE_EXCEEDED/i.test(msg)) {
    return "overloaded";
  }
  return null;
}

/** Factory thật: gọi Gemini TTS streaming qua SDK @google/genai (v1beta). */
export const geminiTtsStreamFactory: TtsStreamFactory = async (key, req) => {
  const stream = await clientFor(key.value).models.generateContentStream({
    model: req.model,
    contents: [{ role: "user", parts: [{ text: req.text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: req.voice },
        },
      },
      abortSignal: req.signal,
    },
  });

  async function* audioBytes(): AsyncGenerator<Uint8Array> {
    for await (const ch of stream) {
      const parts = ch.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const p of parts) {
        if (p.inlineData?.data) {
          yield Buffer.from(p.inlineData.data, "base64");
        }
      }
    }
  }
  return audioBytes();
};

/** Bóc tiêu đề RIFF WAV 44 byte (nếu có) ở đầu luồng để luôn xuất PCM 16-bit LE đồng nhất. */
function stripWavHeaderIfPresent(buf: Uint8Array): Uint8Array {
  if (
    buf.byteLength >= 44 &&
    buf[0] === 0x52 && // R
    buf[1] === 0x49 && // I
    buf[2] === 0x46 && // F
    buf[3] === 0x46 && // F
    buf[8] === 0x57 && // W
    buf[9] === 0x41 && // A
    buf[10] === 0x56 && // V
    buf[11] === 0x45 // E
  ) {
    // Tìm chunk "data" trong header WAV (thường ở offset 36, nhưng dò an toàn).
    let off = 12;
    while (off + 8 <= buf.byteLength) {
      const id = String.fromCharCode(buf[off], buf[off + 1], buf[off + 2], buf[off + 3]);
      const sz = buf[off + 4] | (buf[off + 5] << 8) | (buf[off + 6] << 16) | (buf[off + 7] << 24);
      if (id === "data") return buf.subarray(off + 8);
      if (sz < 0) break;
      off += 8 + sz;
    }
    return buf.subarray(44);
  }
  return buf;
}

export class TtsUnavailableError extends Error {
  constructor(
    public readonly reason: "disabled" | "no-keys" | "quota" | "upstream",
    message: string,
  ) {
    super(message);
    this.name = "TtsUnavailableError";
  }
}

export interface OpenedTtsStream {
  model: string;
  keyIndex: number;
  sampleRate: number;
  chunks: AsyncIterable<Uint8Array>;
}

/**
 * Mở luồng PCM 24 kHz từ Gemini TTS: tự thử qua các khóa trong pool và model dự phòng trước khi trả luồng đầu tiên.
 * Chỉ khi nhận được gói âm thanh đầu tiên hợp lệ mới bàn giao cho Route Handler để stream về trình duyệt.
 */
export async function openTtsStream(
  text: string,
  opts: {
    signal?: AbortSignal;
    pool?: KeyPool;
    models?: string[];
    voice?: string;
    factory?: TtsStreamFactory;
    enabled?: boolean;
  } = {},
): Promise<OpenedTtsStream> {
  if (opts.enabled === false || (opts.enabled === undefined && !ttsEnabled())) {
    throw new TtsUnavailableError("disabled", "Giọng đọc đang tắt trên máy chủ.");
  }
  const pool = opts.pool ?? getTtsKeyPool();
  if (pool.size === 0) {
    throw new TtsUnavailableError("no-keys", "Thiếu khóa API cho dịch vụ giọng đọc.");
  }

  const models = opts.models ?? getTtsModels();
  const voice = opts.voice ?? getTtsVoice();
  const factory = opts.factory ?? geminiTtsStreamFactory;

  let sawQuota = false;
  let lastErr: unknown = null;

  for (const model of models) {
    const candidates = pool.candidates();
    for (const key of candidates) {
      if (opts.signal?.aborted) {
        throw new TtsUnavailableError("upstream", "Yêu cầu đã bị hủy.");
      }
      try {
        const iterable = await factory(key, { model, voice, text, signal: opts.signal });
        const iter = iterable[Symbol.asyncIterator]();

        // Đọc gói đầu tiên để chắc chắn khóa + model thực sự sinh được âm thanh trước khi trả 200 OK.
        let first: Uint8Array | null = null;
        while (true) {
          const step = await iter.next();
          if (step.done) break;
          if (step.value && step.value.byteLength > 0) {
            const stripped = stripWavHeaderIfPresent(step.value);
            if (stripped.byteLength > 0) {
              first = stripped;
              break;
            }
          }
        }
        if (!first) {
          lastErr = new Error("Dịch vụ giọng đọc trả luồng trống.");
          continue;
        }

        pool.markSuccess(key);

        // Bảo đảm mọi gói PCM xuất ra đều chẵn byte (mẫu 16-bit = 2 byte).
        async function* alignedPcm(): AsyncGenerator<Uint8Array> {
          let carry: number | null = null;
          const emit = (raw: Uint8Array): Uint8Array | null => {
            if (raw.byteLength === 0) return null;
            let buf = raw;
            if (carry !== null) {
              const merged = new Uint8Array(raw.byteLength + 1);
              merged[0] = carry;
              merged.set(raw, 1);
              carry = null;
              buf = merged;
            }
            if (buf.byteLength % 2 === 1) {
              carry = buf[buf.byteLength - 1];
              buf = buf.subarray(0, buf.byteLength - 1);
            }
            return buf.byteLength > 0 ? buf : null;
          };

          const head = emit(first!);
          if (head) yield head;
          while (true) {
            const step = await iter.next();
            if (step.done) break;
            if (step.value && step.value.byteLength > 0) {
              const out = emit(step.value);
              if (out) yield out;
            }
          }
        }

        return {
          model,
          keyIndex: key.index,
          sampleRate: TTS_SAMPLE_RATE,
          chunks: alignedPcm(),
        };
      } catch (err) {
        if (opts.signal?.aborted) {
          throw new TtsUnavailableError("upstream", "Yêu cầu đã bị hủy.");
        }
        lastErr = err;
        const failure = classifyTtsError(err);
        if (failure) {
          if (failure === "quota") sawQuota = true;
          // Chỉ đánh dấu nghỉ khóa khi đã hết model dự phòng hoặc lỗi xác thực (vì hạn mức tách theo model).
          if (failure === "auth" || model === models[models.length - 1]) {
            pool.markFailure(key, failure);
          }
          console.warn(`[tts] khóa #${key.index} (${model}) lỗi ${failure}, chuyển khóa/model kế tiếp`);
          continue;
        }
        console.warn(`[tts] khóa #${key.index} (${model}) lỗi không xác định`);
      }
    }
  }

  throw new TtsUnavailableError(
    sawQuota ? "quota" : "upstream",
    sawQuota ? "Dịch vụ giọng đọc tạm hết hạn mức." : `Dịch vụ giọng đọc tạm gián đoạn (${String(lastErr ?? "")})`,
  );
}
