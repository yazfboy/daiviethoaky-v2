import "server-only";

import type { CharacterId } from "@/lib/characters";
import type { PaintingRef } from "@/lib/media/types";
import { lacksDiacritics } from "@/lib/media/videoText";
import { MAX_PAINTING_MS, type PaintingBrief } from "@/lib/paintingProtocol";
import type { KeyPool } from "@/lib/server/keyPool";
import { buildPaintingPrompt } from "@/lib/server/painting/eraStyle";
import {
  checkPaintingVerification,
  cloudflareDrawCall,
  getPaintingModel,
  getPaintingVerifyModel,
  isPaintingEnabled,
  verifyPaintingOnce,
  type PaintingDrawCall,
  type PaintingVerifyCall,
} from "@/lib/server/painting/paintingAi";
import { getPaintingStore, paintingCacheKey, type PaintingStore } from "@/lib/server/painting/paintingStore";

// CHUỖI VẼ TRANH AI DỰ PHÒNG (Phase 5):
//   1. Kiểm PAINTING_ENABLED.
//   2. Tra bộ nhớ đệm theo nhân vật + chủ đề (subjectKey): trúng thì trả ngay (0 lần gọi AI).
//   3. Xây prompt cổ phong theo triều đại (chỉ mô tả tích cực) → gọi model vẽ ĐÚNG 1 lần (Cloudflare Workers AI).
//   4. Gọi Gemini Vision kiểm tranh ĐÚNG 1 lần (kiểm đủ 5 điều cấm AC3 + đúng cảnh + đúng thời kỳ).
//   5. Đạt → lưu đĩa data/paintings/ + ghi chỉ mục + trả PaintingRef. Trượt/lỗi → trả null ("không minh họa").
// Tổng cộng mỗi lượt vẽ mới tối đa +2 lần gọi AI (1 vẽ + 1 kiểm tranh), đúng như đã duyệt.

export interface PaintingOutcome {
  painting: PaintingRef | null;
  reason: string;
  source: "disabled" | "cache" | "generated" | "rejected" | "error";
  ms: number;
  drawMs?: number;
  verifyMs?: number;
  drawCalls: number;
  verifyCalls: number;
  totalAiCalls: number;
  cacheKey?: string;
  verifyKeyIndex?: number;
  error?: string;
}

export interface GeneratePaintingOptions {
  characterId: CharacterId;
  question: string;
  brief: PaintingBrief;
  signal?: AbortSignal;
  overallTimeoutMs?: number;
  enabled?: boolean;
  /** Bỏ qua bộ nhớ đệm (dùng cho eval đo pipeline thật). */
  skipCache?: boolean;
  store?: PaintingStore;
  drawCall?: PaintingDrawCall;
  verifyCall?: PaintingVerifyCall;
  verifyModel?: string;
  verifyPool?: KeyPool;
}

export async function generatePainting(opts: GeneratePaintingOptions): Promise<PaintingOutcome> {
  const t0 = Date.now();
  const key = paintingCacheKey(opts.characterId, opts.brief);
  const done = (
    o: Omit<PaintingOutcome, "ms" | "totalAiCalls" | "cacheKey"> & { drawCalls: number; verifyCalls: number },
  ): PaintingOutcome => ({
    ...o,
    cacheKey: key,
    totalAiCalls: o.drawCalls + o.verifyCalls,
    ms: Date.now() - t0,
  });

  if (!(opts.enabled ?? isPaintingEnabled())) {
    return done({
      painting: null,
      reason: "phần vẽ tranh AI đang tắt (PAINTING_ENABLED=false)",
      source: "disabled",
      drawCalls: 0,
      verifyCalls: 0,
    });
  }

  if (lacksDiacritics(opts.brief.caption)) {
    return done({
      painting: null,
      reason: "chú thích mất dấu tiếng Việt, bỏ qua tranh",
      source: "rejected",
      drawCalls: 0,
      verifyCalls: 0,
    });
  }

  const store = opts.store ?? getPaintingStore();
  if (!opts.skipCache) {
    const cached = store.get(key);
    if (cached) {
      return done({
        painting: cached.painting,
        reason: cached.painting ? `dùng lại tranh đã vẽ (${cached.reason})` : `đã từng loại gần đây (${cached.reason})`,
        source: "cache",
        drawCalls: 0,
        verifyCalls: 0,
      });
    }
  }

  const budget = Math.min(MAX_PAINTING_MS, Math.max(4_000, opts.overallTimeoutMs ?? MAX_PAINTING_MS));
  const prompt = buildPaintingPrompt(opts.characterId, opts.brief.scene);

  // Bước 1: Vẽ tranh (tối đa 1 lần gọi, dành tối đa 70% thời gian ngân sách, tối thiểu 3 giây).
  const drawTimeout = Math.max(3_000, Math.min(20_000, Math.round(budget * 0.72)));
  const drawAc = new AbortController();
  const onOuter = () => drawAc.abort();
  opts.signal?.addEventListener("abort", onOuter, { once: true });
  const drawTimer = setTimeout(() => drawAc.abort(), drawTimeout);

  let drawn: { bytes: Buffer; mime: string };
  let drawMs = 0;
  let drawCalls = 0;
  try {
    drawCalls = 1;
    const td0 = Date.now();
    drawn = await (opts.drawCall ?? cloudflareDrawCall)(prompt, drawAc.signal);
    drawMs = Date.now() - td0;
  } catch (err) {
    drawMs = Date.now() - t0;
    const msg = err instanceof Error ? err.message : String(err);
    const reason = drawAc.signal.aborted && !opts.signal?.aborted ? "hết giờ chờ vẽ tranh" : `lỗi dịch vụ vẽ (${msg})`;
    return done({
      painting: null,
      reason,
      source: "error",
      drawMs,
      drawCalls,
      verifyCalls: 0,
      error: msg,
    });
  } finally {
    clearTimeout(drawTimer);
    opts.signal?.removeEventListener("abort", onOuter);
  }

  if (opts.signal?.aborted) {
    return done({
      painting: null,
      reason: "yêu cầu đã bị hủy",
      source: "error",
      drawMs,
      drawCalls,
      verifyCalls: 0,
      error: "ABORTED",
    });
  }

  // Bước 2: Kiểm tranh bằng Gemini Vision (tối đa 1 lần gọi).
  const remaining = budget - (Date.now() - t0);
  if (remaining < 1_500) {
    return done({
      painting: null,
      reason: "không đủ thời gian kiểm tranh",
      source: "error",
      drawMs,
      drawCalls,
      verifyCalls: 0,
      error: "BUDGET_EXHAUSTED",
    });
  }

  const tv0 = Date.now();
  const ver = await verifyPaintingOnce({
    characterId: opts.characterId,
    question: opts.question,
    brief: opts.brief,
    bytes: drawn.bytes,
    mime: drawn.mime,
    timeoutMs: Math.min(10_000, remaining),
    signal: opts.signal,
    model: opts.verifyModel,
    pool: opts.verifyPool,
    call: opts.verifyCall,
  });
  const verifyMs = Date.now() - tv0;
  const verifyCalls = ver.called ? 1 : 0;

  if (!ver.verification) {
    return done({
      painting: null,
      reason: `kiểm tranh lỗi (${ver.error ?? "không rõ"}), bỏ qua để tránh tranh sai`,
      source: "error",
      drawMs,
      verifyMs,
      drawCalls,
      verifyCalls,
      verifyKeyIndex: ver.keyIndex,
      error: ver.error ?? "VERIFY_FAILED",
    });
  }

  const verdict = checkPaintingVerification(ver.verification);
  if (!verdict.ok) {
    if (!opts.skipCache) store.putNegative(key, verdict.reason);
    return done({
      painting: null,
      reason: `kiểm tranh loại: ${verdict.reason}`,
      source: "rejected",
      drawMs,
      verifyMs,
      drawCalls,
      verifyCalls,
      verifyKeyIndex: ver.keyIndex,
    });
  }

  const saved = store.putPainting(key, opts.brief.caption, drawn.bytes, drawn.mime, verdict.reason);
  return done({
    painting: saved,
    reason: verdict.reason,
    source: "generated",
    drawMs,
    verifyMs,
    drawCalls,
    verifyCalls,
    verifyKeyIndex: ver.keyIndex,
  });
}

/** Một dòng log cho server / QA soát quyết định vẽ, thời gian vẽ và số lần gọi AI (AC6, AC8). */
export function formatPaintingLog(characterId: string, brief: PaintingBrief, o: PaintingOutcome): string {
  const status =
    o.source === "cache"
      ? o.painting
        ? `DÙNG LẠI TỪ BỘ NHỚ ĐỆM (${o.painting.id})`
        : "BỘ NHỚ ĐỆM (đã loại)"
      : o.source === "disabled"
        ? "ĐANG TẮT"
        : o.painting
          ? `VẼ ĐẠT (${o.painting.id})`
          : o.source === "rejected"
            ? "VẼ TRƯỢT KIỂM ĐỊNH"
            : "VẼ LỖI";

  const timings = [
    `tổng ${(o.ms / 1000).toFixed(2).replace(".", ",")} s`,
    o.drawMs !== undefined ? `vẽ ${(o.drawMs / 1000).toFixed(2).replace(".", ",")} s` : "",
    o.verifyMs !== undefined ? `kiểm ${(o.verifyMs / 1000).toFixed(2).replace(".", ",")} s` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const calls =
    o.totalAiCalls === 0
      ? "0 lần gọi AI"
      : `${o.totalAiCalls} lần gọi AI (${o.drawCalls} vẽ ${getPaintingModel()} + ${o.verifyCalls} kiểm ${getPaintingVerifyModel()}${o.verifyKeyIndex ? ` khóa #${o.verifyKeyIndex}` : ""})`;

  return `[tranh-ai] ${characterId} · chủ đề "${brief.subjectKey}" → ${status} · ${timings} · ${calls} · lý do: ${o.reason}${o.error ? ` · lỗi: ${o.error}` : ""}`;
}
