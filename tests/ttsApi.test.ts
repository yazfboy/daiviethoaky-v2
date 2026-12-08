import { describe, expect, it } from "vitest";
import { KeyPool } from "@/lib/server/keyPool";
import { openTtsStream, TtsUnavailableError, type TtsStreamFactory } from "@/lib/server/tts";

function makeWavChunk(pcmBytes: number[]): Uint8Array {
  const header = new Uint8Array(44);
  header.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  header.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  header.set([0x64, 0x61, 0x74, 0x61], 36); // data
  const out = new Uint8Array(44 + pcmBytes.length);
  out.set(header, 0);
  out.set(pcmBytes, 44);
  return out;
}

describe("openTtsStream", () => {
  it("xoay khóa khi khóa đầu bị 429 và bóc header WAV + giữ chẵn byte PCM", async () => {
    const pool = new KeyPool(["SECRET_KEY_ONE", "SECRET_KEY_TWO"]);
    const calls: string[] = [];
    const factory: TtsStreamFactory = async (key, req) => {
      calls.push(`${req.model}#${key.index}`);
      if (key.index === 1) {
        const err = new Error("429 RESOURCE_EXHAUSTED");
        throw err;
      }
      async function* gen() {
        // 44-byte WAV header + 3 byte PCM lẻ, rồi 3 byte PCM lẻ nữa -> tổng 6 byte chẵn
        yield makeWavChunk([1, 2, 3]);
        yield new Uint8Array([4, 5, 6]);
      }
      return gen();
    };

    const opened = await openTtsStream("Tháng Ba năm một nghìn hai trăm tám mươi tám.", {
      pool,
      models: ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"],
      factory,
      enabled: true,
    });

    expect(opened.keyIndex).toBe(2);
    expect(calls).toEqual(["gemini-3.8-flash-lite-tts#1", "gemini-3.8-flash-lite-tts#2"]);

    const collected: number[] = [];
    for await (const c of opened.chunks) {
      expect(c.byteLength % 2).toBe(0);
      collected.push(...c);
    }
    expect(collected).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("chuyển sang model dự phòng khi model chính hết hạn mức trên mọi khóa", async () => {
    const pool = new KeyPool(["KEY_A"]);
    const triedModels: string[] = [];
    const factory: TtsStreamFactory = async (_key, req) => {
      triedModels.push(req.model);
      if (req.model === "gemini-3.8-flash-lite-tts") {
        throw new Error("429 quota exceeded");
      }
      async function* gen() {
        yield new Uint8Array([10, 20, 30, 40]);
      }
      return gen();
    };

    const opened = await openTtsStream("Bạch Đằng", {
      pool,
      models: ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"],
      factory,
      enabled: true,
    });
    expect(opened.model).toBe("gemini-3.8-flash-tts");
    expect(triedModels).toEqual(["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"]);
  });

  it("báo TtsUnavailableError (reason='quota') và không lộ khóa khi mọi khóa đều lỗi", async () => {
    const secret = "AIzaSyFAKE_SECRET_DO_NOT_LEAK_12345";
    const pool = new KeyPool([secret]);
    const factory: TtsStreamFactory = async () => {
      throw new Error("429 RESOURCE_EXHAUSTED");
    };

    let caught: unknown;
    try {
      await openTtsStream("Trần Hưng Đạo", {
        pool,
        models: ["gemini-3.8-flash-lite-tts"],
        factory,
        enabled: true,
      });
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(TtsUnavailableError);
    expect((caught as TtsUnavailableError).reason).toBe("quota");
    expect((caught as Error).message).not.toContain(secret);
  });

  it("từ chối gọn khi TTS_ENABLED=false", async () => {
    const pool = new KeyPool(["KEY_A"]);
    await expect(openTtsStream("Xin chào", { pool, enabled: false })).rejects.toThrow(TtsUnavailableError);
  });
});
