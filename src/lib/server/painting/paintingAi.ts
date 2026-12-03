import "server-only";

import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { getCharacter, type CharacterId } from "@/lib/characters";
import type { PaintingBrief } from "@/lib/paintingProtocol";
import { classifyError } from "@/lib/server/chatStream";
import { KeyPool, parseKeys, type PoolKey } from "@/lib/server/keyPool";
import { ERA_PROFILES } from "@/lib/server/painting/eraStyle";

// GỌI MODEL VẼ TRANH (Cloudflare Workers AI) VÀ MODEL KIỂM TRANH (Gemini Vision) — Phase 5.
// Hạn mức đã duyệt ở mục (e): tối đa +2 lần gọi AI mỗi lượt vẽ mới = 1 lần vẽ + 1 lần kiểm tranh.
// Không bao giờ log giá trị khóa/token.

export const DEFAULT_PAINTING_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const DEFAULT_PAINTING_VERIFY_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_PAINTING_STEPS = 3;

/** Tắt hẳn phần vẽ tranh bằng PAINTING_ENABLED=false (AC4, công tắc khẩn). */
export function isPaintingEnabled(): boolean {
  return !/^(false|0|off|no)$/i.test(process.env.PAINTING_ENABLED?.trim() ?? "");
}

export function getPaintingModel(): string {
  return process.env.PAINTING_MODEL?.trim() || DEFAULT_PAINTING_MODEL;
}

export function getPaintingVerifyModel(): string {
  return process.env.PAINTING_VERIFY_MODEL?.trim() || DEFAULT_PAINTING_VERIFY_MODEL;
}

export function getPaintingSteps(): number {
  const n = Number(process.env.PAINTING_STEPS);
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : DEFAULT_PAINTING_STEPS;
}

export interface CloudflareAccount {
  index: number;
  accountId: string;
  apiToken: string;
}

/**
 * Đọc danh sách tài khoản Cloudflare Workers AI từ CLOUDFLARE_ACCOUNT_ID và CLOUDFLARE_API_TOKEN
 * (hỗ trợ 1 tài khoản hoặc nhiều tài khoản ngăn cách bằng dấu phẩy theo đúng thứ tự tương ứng).
 */
export function parseCloudflareAccounts(
  rawIds = process.env.CLOUDFLARE_ACCOUNT_ID,
  rawTokens = process.env.CLOUDFLARE_API_TOKEN,
): CloudflareAccount[] {
  const ids = (rawIds ?? "").split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  const tokens = (rawTokens ?? "").split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  const count = Math.min(ids.length, tokens.length);
  const out: CloudflareAccount[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ index: i + 1, accountId: ids[i], apiToken: tokens[i] });
  }
  return out;
}

export function getCloudflareConfig(): { accountId: string; apiToken: string } | null {
  const first = parseCloudflareAccounts()[0];
  return first ? { accountId: first.accountId, apiToken: first.apiToken } : null;
}

const globalForCfCooldown = globalThis as unknown as {
  __dvhkCfCursor?: number;
  __dvhkCfCooldown?: Map<number, number>;
};

function pickCloudflareAccount(accounts: CloudflareAccount[], now = Date.now()): CloudflareAccount | null {
  if (accounts.length === 0) return null;
  globalForCfCooldown.__dvhkCfCooldown ??= new Map();
  const cur = (globalForCfCooldown.__dvhkCfCursor ?? 0) % accounts.length;
  globalForCfCooldown.__dvhkCfCursor = (cur + 1) % accounts.length;
  const ordered = [...accounts.slice(cur), ...accounts.slice(0, cur)];
  const ready = ordered.find((a) => (globalForCfCooldown.__dvhkCfCooldown!.get(a.index) ?? 0) <= now);
  return ready ?? ordered[0];
}

function markCloudflareFailure(index: number, status?: number, now = Date.now()): void {
  globalForCfCooldown.__dvhkCfCooldown ??= new Map();
  // 429 trên Workers AI Free thường là hết 10.000 neurons/ngày → cho nghỉ 30 phút để ưu tiên tài khoản khác.
  const ms = status === 429 ? 30 * 60_000 : status === 401 || status === 403 ? 60 * 60_000 : 15_000;
  globalForCfCooldown.__dvhkCfCooldown.set(index, now + ms);
}

// ───────────── Bước 1: Vẽ tranh (Cloudflare Workers AI, tối đa 1 lần gọi) ─────────────

export interface DrawResult {
  bytes: Buffer;
  mime: string;
}

export type PaintingDrawCall = (prompt: string, signal: AbortSignal) => Promise<DrawResult>;

function detectMime(bytes: Buffer, fallback: string): string {
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return fallback;
}

export const cloudflareDrawCall: PaintingDrawCall = async (prompt, signal) => {
  const acct = pickCloudflareAccount(parseCloudflareAccounts());
  if (!acct) throw new Error("NOT_CONFIGURED");
  const model = getPaintingModel();
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acct.accountId)}/ai/run/${model}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${acct.apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, steps: getPaintingSteps() }),
    signal,
  });
  if (!res.ok) {
    markCloudflareFailure(acct.index, res.status);
    const err = new Error(`CF_HTTP_${res.status}`);
    (err as { status?: number }).status = res.status;
    throw err;
  }
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("application/json")) {
    const data = (await res.json()) as { success?: boolean; result?: { image?: unknown }; errors?: unknown };
    const b64 = data?.result?.image;
    if (typeof b64 !== "string" || b64.length < 100) throw new Error("CF_EMPTY_IMAGE");
    const bytes = Buffer.from(b64, "base64");
    return { bytes, mime: detectMime(bytes, "image/jpeg") };
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 100) throw new Error("CF_EMPTY_IMAGE");
  return { bytes, mime: detectMime(bytes, ct.split(";")[0] || "image/jpeg") };
};

// ───────────── Bước 2: Kiểm tranh (Gemini Vision, tối đa 1 lần gọi) ─────────────

export interface PaintingVerification {
  matchesScene: boolean;
  samePeriod: boolean;
  hasTextOrSeal: boolean;
  hasModernObject: boolean;
  hasGore: boolean;
  hasCloseupPortrait: boolean;
  wrongDynastyOrForeign: boolean;
  note: string;
}

export const PAINTING_VERIFY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    matchesScene: { type: Type.BOOLEAN },
    samePeriod: { type: Type.BOOLEAN },
    hasTextOrSeal: { type: Type.BOOLEAN },
    hasModernObject: { type: Type.BOOLEAN },
    hasGore: { type: Type.BOOLEAN },
    hasCloseupPortrait: { type: Type.BOOLEAN },
    wrongDynastyOrForeign: { type: Type.BOOLEAN },
    note: { type: Type.STRING },
  },
  required: [
    "matchesScene",
    "samePeriod",
    "hasTextOrSeal",
    "hasModernObject",
    "hasGore",
    "hasCloseupPortrait",
    "wrongDynastyOrForeign",
    "note",
  ],
  propertyOrdering: [
    "matchesScene",
    "samePeriod",
    "hasTextOrSeal",
    "hasModernObject",
    "hasGore",
    "hasCloseupPortrait",
    "wrongDynastyOrForeign",
    "note",
  ],
};

export function buildPaintingVerifyPrompt(opts: {
  characterId: CharacterId;
  question: string;
  brief: PaintingBrief;
}): string {
  const name = getCharacter(opts.characterId)?.name ?? opts.characterId;
  const era = ERA_PROFILES[opts.characterId];
  return [
    `Bạn là giám khảo nghiêm khắc kiểm định tranh minh họa cổ phong cho ứng dụng lịch sử Việt Nam.`,
    `NHÂN VẬT: ${name} (${era.eraNameVi}, tối đa năm ${era.maxYear}).`,
    `CÂU HỎI NGƯỜI DÙNG: ${opts.question}`,
    `CHÚ THÍCH DỰ KIẾN: ${opts.brief.caption}`,
    `MÔ TẢ CẢNH DỰ KIẾN: ${opts.brief.scene}`,
    `ĐẶC ĐIỂM THỜI KỲ CẦN KHỚP: ${era.verifyHintsVi}`,
    `Hãy xem kỹ toàn bộ bức tranh (kể cả 4 góc, cờ hiệu, cuộn giấy, vách tường, trang phục, vũ khí, gương mặt) và chấm từng mục:`,
    `- matchesScene: tranh phải thể hiện ĐÚNG trọng tâm cảnh mà câu hỏi và chú thích mô tả (vd hỏi hội nghị trong điện thì phải có sân/điện gỗ và đoàn người họp, không chấp nhận cảnh bến nước chung chung không liên quan).`,
    `- samePeriod: bối cảnh, kiến trúc, đồ vật, vũ khí có hợp thời kỳ ${era.eraNameVi} của miền Bắc/Trung Việt Nam cổ không (không có yếu tố thời sau).`,
    `- hasTextOrSeal: SOI THẬT KỸ 4 góc ảnh, viền mép, cột gỗ, mái hiên, biển/hoành phi/câu đối, cờ hiệu, cuộn giấy và nền trời. Nếu thấy DÙ CHỈ MỘT CHÚT chữ viết (chữ Hán, Quốc ngữ, Latin, nét nguệch ngoạc giống chữ), chữ ký họa sĩ, hoành phi/câu đối hay chấm đỏ vuông giống con dấu/ấn triện thì BẮT BUỘC trả true.`,
    `- hasModernObject: true nếu có đồ vật hiện đại hoặc phương tiện thời sau (ô tô, xe máy, xe ngựa kiểu Âu hiện đại, đèn điện, bê tông, dây điện, quần áo hiện đại, súng hiện đại, tàu máy, v.v.).`,
    `- hasGore: true nếu có máu me, vết thương, xác chết hay cảnh chém giết cận cảnh.`,
    `- hasCloseupPortrait: true nếu vẽ chân dung cận mặt hoặc bán thân rõ mặt nhân vật lịch sử.`,
    `- wrongDynastyOrForeign: true nếu trang phục, giáp trụ hoặc kiến trúc không mang nét Đại Việt mà lẫn rõ sang nước khác hoặc triều đại khác (như samurai Nhật, giáp Tây phương, cung đình Mãn Thanh / tóc đuôi sam, đền tháp Ấn Độ/Khmer/Thái Lan xa lạ với bối cảnh Đại Việt).`,
    `- note: 1 câu tiếng Việt ngắn gọn (tối đa 25 chữ) nhận xét tranh.`,
  ].join("\n");
}

export function parsePaintingVerification(raw: string): PaintingVerification | null {
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    const bools = [
      "matchesScene",
      "samePeriod",
      "hasTextOrSeal",
      "hasModernObject",
      "hasGore",
      "hasCloseupPortrait",
      "wrongDynastyOrForeign",
    ] as const;
    for (const k of bools) if (typeof d[k] !== "boolean") return null;
    const note = typeof d.note === "string" ? d.note.replace(/\s+/g, " ").trim().slice(0, 160) : "";
    return {
      matchesScene: d.matchesScene as boolean,
      samePeriod: d.samePeriod as boolean,
      hasTextOrSeal: d.hasTextOrSeal as boolean,
      hasModernObject: d.hasModernObject as boolean,
      hasGore: d.hasGore as boolean,
      hasCloseupPortrait: d.hasCloseupPortrait as boolean,
      wrongDynastyOrForeign: d.wrongDynastyOrForeign as boolean,
      note,
    };
  } catch {
    return null;
  }
}

/** Luật cứng sau bước kiểm tranh (khớp tuyệt đối AC3). */
export function checkPaintingVerification(v: PaintingVerification): { ok: boolean; reason: string } {
  if (v.hasTextOrSeal) return { ok: false, reason: `có chữ viết hoặc con dấu (${v.note})` };
  if (v.hasModernObject) return { ok: false, reason: `có vật thể hiện đại (${v.note})` };
  if (v.hasGore) return { ok: false, reason: `có máu me hoặc cảnh giết chóc cận cảnh (${v.note})` };
  if (v.hasCloseupPortrait) return { ok: false, reason: `vẽ chân dung cận mặt (${v.note})` };
  if (v.wrongDynastyOrForeign) return { ok: false, reason: `sai triều đại hoặc lẫn trang phục nước khác (${v.note})` };
  if (!v.samePeriod) return { ok: false, reason: `không đúng thời kỳ (${v.note})` };
  if (!v.matchesScene) return { ok: false, reason: `không khớp cảnh lịch sử (${v.note})` };
  return { ok: true, reason: v.note || "đạt kiểm định" };
}

export interface PaintingVerifyRequest {
  model: string;
  prompt: string;
  bytes: Buffer;
  mime: string;
  signal: AbortSignal;
}

export type PaintingVerifyCall = (key: PoolKey, req: PaintingVerifyRequest) => Promise<string>;

const clients = new Map<number, GoogleGenAI>();

export const geminiPaintingVerifyCall: PaintingVerifyCall = async (key, req) => {
  let client = clients.get(key.index);
  if (!client) {
    client = new GoogleGenAI({ apiKey: key.value });
    clients.set(key.index, client);
  }
  const res = await client.models.generateContent({
    model: req.model,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: req.mime, data: req.bytes.toString("base64") } },
          { text: req.prompt },
        ],
      },
    ],
    config: {
      temperature: 0,
      maxOutputTokens: 256,
      responseMimeType: "application/json",
      responseSchema: PAINTING_VERIFY_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      abortSignal: req.signal,
    },
  });
  return res.text ?? "";
};

const globalForPool = globalThis as unknown as { __dvhkPaintingVerifyPools?: Map<string, KeyPool> };

export function getPaintingVerifyKeyPool(model: string = getPaintingVerifyModel()): KeyPool {
  globalForPool.__dvhkPaintingVerifyPools ??= new Map();
  let pool = globalForPool.__dvhkPaintingVerifyPools.get(model);
  if (!pool) {
    pool = new KeyPool(parseKeys(process.env.GEMINI_API_KEYS));
    globalForPool.__dvhkPaintingVerifyPools.set(model, pool);
  }
  return pool;
}

/** Gọi Gemini Vision đúng 1 lần (chọn khóa khỏe kế tiếp trong pool, lỗi thì đánh dấu nghỉ cho lượt sau). */
export async function verifyPaintingOnce(opts: {
  characterId: CharacterId;
  question: string;
  brief: PaintingBrief;
  bytes: Buffer;
  mime: string;
  timeoutMs: number;
  signal?: AbortSignal;
  model?: string;
  pool?: KeyPool;
  call?: PaintingVerifyCall;
}): Promise<{ verification: PaintingVerification | null; keyIndex?: number; error?: string; called: boolean }> {
  const model = opts.model ?? getPaintingVerifyModel();
  const pool = opts.pool ?? getPaintingVerifyKeyPool(model);
  const key = pool.candidates()[0];
  if (!key) return { verification: null, error: "NO_GEMINI_KEY", called: false };

  const ac = new AbortController();
  const onOuter = () => ac.abort();
  opts.signal?.addEventListener("abort", onOuter, { once: true });
  const timer = setTimeout(() => ac.abort(), opts.timeoutMs);
  try {
    const raw = await (opts.call ?? geminiPaintingVerifyCall)(key, {
      model,
      prompt: buildPaintingVerifyPrompt({ characterId: opts.characterId, question: opts.question, brief: opts.brief }),
      bytes: opts.bytes,
      mime: opts.mime,
      signal: ac.signal,
    });
    pool.markSuccess(key);
    const parsed = parsePaintingVerification(raw);
    if (!parsed) return { verification: null, keyIndex: key.index, error: "INVALID_VERIFY_JSON", called: true };
    return { verification: parsed, keyIndex: key.index, called: true };
  } catch (err) {
    const kind = ac.signal.aborted && !opts.signal?.aborted ? "timeout" : classifyError(err);
    if (kind === "quota" || kind === "overloaded" || kind === "auth") pool.markFailure(key, kind);
    if (kind === "timeout") pool.markFailure(key, "overloaded");
    const status = (err as { status?: number })?.status;
    return {
      verification: null,
      keyIndex: key.index,
      error: `${kind}${status ? ` ${status}` : ""}`,
      called: true,
    };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onOuter);
  }
}
