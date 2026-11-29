import "server-only";

import { GoogleGenAI, MediaResolution, ThinkingLevel, Type } from "@google/genai";
import { formatClock, MAX_CLIP_SEC, MIN_CLIP_SEC, parseClock, VIDEO_NATURES } from "@/lib/media/video";
import type { VideoNature } from "@/lib/media/types";
import { hasPhrase, mentionsAny, syllables } from "@/lib/media/videoText";
import type { VideoBrief } from "@/lib/videoProtocol";
import { classifyError } from "@/lib/server/chatStream";
import { KeyPool, parseKeys, type PoolKey } from "@/lib/server/keyPool";

// Gọi Gemini xem video YouTube (Phase 4): CẮT (xem cả video, chọn đoạn 15–90 giây) và KIỂM ĐỊNH (chỉ xem
// đúng đoạn đã cắt, chép ý lời bình, xếp loại hình, viết chú thích). Gemini nhận thẳng link YouTube công khai:
// app không tải video về.
// Model riêng (mặc định gemini-3.1-flash-lite, cùng model chính của đạo diễn) để không ăn hạn mức của model chat.

export const DEFAULT_VIDEO_MODEL = "gemini-3.1-flash-lite";
/**
 * Mặc định KHÔNG có model dự phòng: model dự phòng hợp lý duy nhất (gemini-3.5-flash-lite) cũng là model chat, mà mỗi
 * lần xem video tốn ~50 nghìn token trên cùng project, làm chậm và ăn hạn mức của lời thoại (đo ở eval/do-chu-dau-video.md).
 * Muốn dùng thì đặt VIDEO_FALLBACK_MODEL=<model>.
 */
export const DEFAULT_VIDEO_FALLBACK_MODEL: string | null = null;

export function getVideoModel(): string {
  return process.env.VIDEO_MODEL?.trim() || DEFAULT_VIDEO_MODEL;
}

/**
 * Model của bước KIỂM ĐỊNH (chỉ xem đoạn đã cắt, 2–5 nghìn token): khác model cắt để việc kiểm định độc lập hơn, và
 * ổn định hơn model cắt. Bước này chạy sau khi lời thoại đã ra chữ đầu nên không làm chậm chữ đầu.
 */
export const DEFAULT_VERIFY_MODEL = "gemini-3.5-flash-lite";

export function getVerifyModel(): string {
  return process.env.VIDEO_VERIFY_MODEL?.trim() || DEFAULT_VERIFY_MODEL;
}

/** VIDEO_FALLBACK_MODEL=<model> để bật dự phòng cho lần gọi thứ 2 trở đi; trống hoặc none: chỉ dùng model chính. */
export function getVideoFallbackModel(): string | null {
  const raw = process.env.VIDEO_FALLBACK_MODEL?.trim();
  if (!raw || /^(none|off|false|0)$/i.test(raw)) return DEFAULT_VIDEO_FALLBACK_MODEL;
  return raw;
}

function getThinkingLevel(): ThinkingLevel | undefined {
  const raw = (process.env.VIDEO_THINKING_LEVEL ?? "").trim().toUpperCase();
  if (!raw || raw === "NONE") return undefined;
  return (Object.values(ThinkingLevel) as string[]).includes(raw) ? (raw as ThinkingLevel) : undefined;
}

export interface VideoModelRequest {
  model: string;
  videoId: string;
  /** Chỉ xem khoảng này (giây); không có thì xem cả video. */
  clip?: { start: number; end: number };
  /** Số khung hình mỗi giây đưa cho model (lời bình vẫn nghe đủ). */
  fps: number;
  prompt: string;
  schema: Record<string, unknown>;
  signal: AbortSignal;
}

export interface VideoModelResult {
  text: string;
  promptTokens: number;
}

/** Gọi model, trả JSON thô và số token đầu vào. Tách riêng để test không cần mạng. */
export type VideoModelCall = (key: PoolKey, req: VideoModelRequest) => Promise<VideoModelResult>;

const clients = new Map<number, GoogleGenAI>();

export const geminiVideoCall: VideoModelCall = async (key, req) => {
  let client = clients.get(key.index);
  if (!client) {
    client = new GoogleGenAI({ apiKey: key.value });
    clients.set(key.index, client);
  }
  const thinkingLevel = getThinkingLevel();
  const res = await client.models.generateContent({
    model: req.model,
    contents: [
      {
        role: "user",
        parts: [
          {
            fileData: { fileUri: `https://www.youtube.com/watch?v=${req.videoId}` },
            videoMetadata: {
              fps: req.fps,
              ...(req.clip ? { startOffset: `${req.clip.start}s`, endOffset: `${req.clip.end}s` } : {}),
            },
          },
          { text: req.prompt },
        ],
      },
    ],
    config: {
      temperature: 0,
      mediaResolution: MediaResolution.MEDIA_RESOLUTION_LOW,
      responseMimeType: "application/json",
      responseSchema: req.schema,
      maxOutputTokens: 1024,
      ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
      abortSignal: req.signal,
    },
  });
  return { text: res.text ?? "", promptTokens: res.usageMetadata?.promptTokenCount ?? 0 };
};

const globalForPool = globalThis as unknown as { __dvhkVideoPools?: Map<string, KeyPool> };

/** Key pool riêng của phần video, mỗi model một pool (dùng lại class KeyPool, không đổi cơ chế xoay vòng). */
export function getVideoKeyPool(model: string = getVideoModel()): KeyPool {
  globalForPool.__dvhkVideoPools ??= new Map();
  let pool = globalForPool.__dvhkVideoPools.get(model);
  if (!pool) {
    pool = new KeyPool(parseKeys(process.env.GEMINI_API_KEYS));
    globalForPool.__dvhkVideoPools.set(model, pool);
  }
  return pool;
}

class AttemptTimeout extends Error {}

export interface CallStats {
  /** Tổng số lần gửi yêu cầu tới AI, kể cả lần thử lại. */
  calls: number;
  /** Số lần thử lại do khóa hoặc model lỗi, quá giờ (lần gửi thứ 2 trở đi của cùng một việc cắt hay kiểm định). */
  retries: number;
  promptTokens: number;
  errors: string[];
  /** Khóa bị từ chối (401/403) trong lượt: không dùng lại ở lần gọi sau, với model nào cũng vậy. */
  deadKeys: Set<number>;
}

export function newCallStats(): CallStats {
  return { calls: 0, retries: 0, promptTokens: 0, errors: [], deadKeys: new Set() };
}

/**
 * Gọi lần lượt từng khóa (không gửi song song: mỗi lần xem video tốn hàng chục nghìn token). Lần 1 dùng model chính,
 * từ lần 2 dùng model dự phòng (nếu có). Khóa hết hạn mức, bị từ chối, quá tải hoặc quá giờ thì đổi khóa; model không
 * tồn tại (404) thì chuyển sang model dự phòng; lỗi yêu cầu khác (vd video riêng tư, đã gỡ) thì dừng ngay.
 */
export async function callVideoModel(
  req: Omit<VideoModelRequest, "signal" | "model">,
  opts: {
    call: VideoModelCall;
    model: string;
    fallbackModel?: string | null;
    /** Dùng một pool cho mọi model (test); không có thì mỗi model một pool riêng. */
    pool?: KeyPool;
    /** Thời gian chờ tối đa của mỗi lần gọi. */
    timeoutMs: number;
    /** Mốc hết giờ của cả lượt (ms, Date.now()): mỗi lần thử chỉ được dùng phần thời gian còn lại. */
    deadline?: number;
    maxAttempts?: number;
    signal?: AbortSignal;
    stats: CallStats;
  },
): Promise<string | null> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const poolFor = (m: string) => opts.pool ?? getVideoKeyPool(m);
  const lists = new Map<string, PoolKey[]>();
  const nextKey = (m: string): PoolKey | undefined => {
    if (!lists.has(m)) lists.set(m, poolFor(m).candidates());
    const list = lists.get(m)!;
    while (list.length > 0) {
      const k = list.shift()!;
      if (!opts.stats.deadKeys.has(k.index)) return k;
    }
    return undefined;
  };
  let useFallback = false;
  let sent = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (opts.signal?.aborted) return null;
    const remaining = opts.deadline !== undefined ? opts.deadline - Date.now() : Infinity;
    if (remaining < 1_500) {
      opts.stats.errors.push("hết thời gian của lượt");
      break;
    }
    const attemptTimeoutMs = Math.min(opts.timeoutMs, remaining);
    const model = (attempt > 0 || useFallback) && opts.fallbackModel ? opts.fallbackModel : opts.model;
    const key = nextKey(model);
    if (!key) break;
    const pool = poolFor(model);
    const ac = new AbortController();
    const onAbort = () => ac.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    opts.stats.calls++;
    if (++sent > 1) opts.stats.retries++;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          ac.abort();
          reject(new AttemptTimeout("timeout"));
        }, attemptTimeoutMs);
      });
      const res = await Promise.race([opts.call(key, { ...req, model, signal: ac.signal }), timeout]);
      pool.markSuccess(key);
      opts.stats.promptTokens += res.promptTokens;
      return res.text;
    } catch (err) {
      if (opts.signal?.aborted) return null;
      const kind = err instanceof AttemptTimeout ? "timeout" : classifyError(err);
      const status = (err as { status?: number })?.status;
      opts.stats.errors.push(`khóa #${key.index} ${model} ${kind}${status ? ` ${status}` : ""}`);
      if (kind === "quota" || kind === "overloaded") pool.markFailure(key, kind);
      if (kind === "timeout") pool.markFailure(key, "overloaded");
      if (kind === "auth") {
        // Khóa bị từ chối thì hỏng với mọi model: cho nghỉ ở mọi pool video, không dùng lại trong lượt.
        for (const p of new Set([pool, ...(globalForPool.__dvhkVideoPools?.values() ?? [])])) p.markFailure(key, "auth");
        opts.stats.deadKeys.add(key.index);
        attempt--; // khóa hỏng trả lỗi ngay, không tính vào số lần thử
      }
      if (kind === "fatal") {
        if (status === 404 && opts.fallbackModel && model !== opts.fallbackModel) {
          useFallback = true;
          continue;
        }
        return null;
      }
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
  return null;
}

// ───────────── Prompt và lược đồ ─────────────

export interface CutContext {
  characterName: string;
  presentYear: number;
  question: string;
  brief: VideoBrief;
  video: { title: string; channel: string; durationSec: number | null };
}

function briefLine(brief: VideoBrief): string {
  const years = brief.years.length ? ` (năm ${brief.years.join(", ")})` : "";
  const focus = brief.focus?.length ? `; trọng tâm câu hỏi: ${brief.focus.join(" / ")}` : "";
  return `${brief.query}${years}${focus}`;
}

function avoidLine(brief: VideoBrief, presentYear: number): string {
  const avoid = brief.avoid.length ? `${brief.avoid.join(", ")}, ` : "";
  return `Không chọn nội dung về: ${avoid}việc xảy ra sau năm ${presentYear}.`;
}

export function buildCutPrompt(ctx: CutContext): string {
  const dur = ctx.video.durationSec ? `, dài ${formatClock(ctx.video.durationSec)}` : "";
  return [
    "Bạn là biên tập viên tư liệu cho một ứng dụng trò chuyện nhập vai với nhân vật lịch sử Việt Nam.",
    `Người dùng đang trò chuyện với ${ctx.characterName} (nhân vật chỉ biết những việc tới năm ${ctx.presentYear}) và vừa hỏi: "${ctx.question.slice(0, 400)}"`,
    `Nội dung cần minh họa: ${briefLine(ctx.brief)}. ${avoidLine(ctx.brief, ctx.presentYear)}`,
    `Video kèm theo: "${ctx.video.title}" của kênh ${ctx.video.channel}${dur}.`,
    "",
    `Nhiệm vụ: tìm MỘT đoạn liên tục dài ${MIN_CLIP_SEC}–${MAX_CLIP_SEC} giây trong video mà lời bình và hình ảnh ĐỀU nói chủ yếu về đúng nội dung cần minh họa, đúng thời kỳ.`,
    "- Đoạn phải đúng trọng tâm câu hỏi: đúng nơi, sự kiện, người hoặc tác phẩm được hỏi. Không chọn đoạn chỉ cùng thời kỳ hay cùng nhân vật nhưng nói việc khác (vd hỏi về Vạn Kiếp thì không chọn đoạn kể trận Bạch Đằng).",
    "- Không chọn đoạn chỉ nhắc lướt qua nội dung đó rồi nói sang việc khác.",
    "- Không chọn đoạn nói về sự kiện cùng tên ở thời kỳ khác.",
    "- Không chọn phần mở đầu chương trình, quảng cáo, phỏng vấn lạc đề.",
    "- Bắt đầu đoạn ở đầu một câu lời bình, kết thúc ở cuối câu.",
    "- Không có đoạn nào đạt yêu cầu thì found = false.",
    "reason: một câu ngắn nói vì sao chọn hoặc không chọn. start, end: mốc thời gian trong video, dạng mm:ss (hoặc h:mm:ss).",
  ].join("\n");
}

export const CUT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reason: { type: Type.STRING },
    found: { type: Type.BOOLEAN },
    start: { type: Type.STRING },
    end: { type: Type.STRING },
  },
  required: ["reason", "found", "start", "end"],
  propertyOrdering: ["reason", "found", "start", "end"],
};

export interface CutResult {
  found: boolean;
  start: number;
  end: number;
  reason: string;
}

export function parseCut(raw: string): CutResult | null {
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const r = d as Record<string, unknown>;
  if (typeof r.found !== "boolean") return null;
  const reason = typeof r.reason === "string" ? r.reason.trim().slice(0, 200) : "";
  if (!r.found) return { found: false, start: 0, end: 0, reason };
  const start = parseClock(r.start);
  const end = parseClock(r.end);
  if (start === null || end === null || end <= start) return null;
  return { found: true, start, end, reason };
}

/**
 * Đưa đoạn cắt về độ dài cho phép: dài quá thì cắt bớt đuôi; ngắn quá thì kéo dài đuôi (nếu còn video)
 * để bước kiểm định xem và quyết định. Trả null nếu không thể.
 */
export function normalizeClip(start: number, end: number, durationSec: number | null): { start: number; end: number } | null {
  let s = Math.max(0, Math.floor(start));
  let e = Math.floor(end);
  if (durationSec !== null) {
    if (s >= durationSec) return null;
    e = Math.min(e, durationSec);
  }
  if (e - s > MAX_CLIP_SEC) e = s + MAX_CLIP_SEC;
  if (e - s < MIN_CLIP_SEC) {
    e = s + MIN_CLIP_SEC;
    if (durationSec !== null && e > durationSec) {
      s = Math.max(0, durationSec - MIN_CLIP_SEC);
      e = durationSec;
    }
  }
  return e - s >= MIN_CLIP_SEC ? { start: s, end: e } : null;
}

export interface VerifyContext extends CutContext {
  clip: { start: number; end: number };
}

export function buildVerifyPrompt(ctx: VerifyContext): string {
  return [
    `Đây là đoạn trích từ ${formatClock(ctx.clip.start)} tới ${formatClock(ctx.clip.end)} của video "${ctx.video.title}" (kênh ${ctx.video.channel}).`,
    `Người dùng đang trò chuyện với ${ctx.characterName} (nhân vật chỉ biết những việc tới năm ${ctx.presentYear}) và hỏi: "${ctx.question.slice(0, 400)}"`,
    `Đoạn này được chọn để minh họa: ${briefLine(ctx.brief)}. ${avoidLine(ctx.brief, ctx.presentYear)}`,
    "Chỉ dựa vào lời bình nghe được và hình thấy được TRONG ĐOẠN NÀY, trả lời (mọi chữ viết bằng tiếng Việt có đủ dấu):",
    "- heard: tóm ý lời bình, tối đa 60 chữ.",
    "- seen: tả hình ảnh, tối đa 40 chữ.",
    '- years: các năm được nhắc tới trong lời bình hoặc chữ trên hình, dạng số (vd "1288"); không có thì rỗng.',
    "- askedAbout: điều câu hỏi hỏi tới, tức trọng tâm câu hỏi (một nơi, một sự kiện, một người hoặc một tác phẩm cụ thể), một cụm ngắn.",
    "- mainSubject: chủ đề chính của đoạn (chiếm phần lớn thời lượng).",
    "- sameFocus: true nếu chủ đề chính của đoạn đúng là askedAbout (cùng nơi, cùng sự kiện, cùng người hoặc cùng tác phẩm). false nếu đoạn chỉ cùng thời kỳ hay cùng nhân vật nhưng nói việc khác; ví dụ hỏi về Vạn Kiếp mà đoạn kể trận Bạch Đằng thì false. Đoạn nói đúng việc được hỏi bằng tên gọi khác, hoặc nêu nơi rộng hơn có chứa nơi được hỏi, hoặc kể việc được hỏi như một phần của câu chuyện lớn hơn mà vẫn là phần chính của đoạn, thì vẫn là true.",
    "- samePeriod: true nếu phần chính của đoạn kể đúng thời kỳ của nội dung cần minh họa. Cùng địa điểm mà kể chuyện của thời kỳ khác, sớm hơn hay muộn hơn (vd hỏi Thăng Long thời Lý mà đoạn kể Hà Nội thời Pháp thuộc), thì false. Cảnh quay di tích ngày nay mà không kể chuyện của thời kỳ khác thì true.",
    "- matches: true nếu sameFocus và samePeriod đều là true, chủ đề chính đúng là nội dung cần minh họa và đoạn không nói về một thời kỳ hay sự kiện khác. Đoạn KHÔNG cần nhắc năm, KHÔNG cần chứa mọi chi tiết của nội dung cần minh họa. false nếu chủ đề chính là việc khác, thời kỳ khác, hoặc nội dung cần minh họa chỉ được nhắc lướt.",
    "- nature: tu-lieu (hình quay di tích, hiện vật, lễ hội ngày nay), phim-tai-lieu (phỏng vấn, sơ đồ, lời bình xen cảnh), dung-lai (có diễn viên, phim truyện, cảnh dựng, sân khấu tái hiện), hoat-hinh (phim hoạt hình, đồ họa chuyển động). Đoạn có cảnh dựng lại thì chọn dung-lai; có hoạt hình thì chọn hoat-hinh.",
    '- caption: một câu tiếng Việt CÓ ĐỦ DẤU (viết "Đoạn phim tái hiện…", không viết "Doan phim tai hien…"), tối đa 35 chữ, nói đoạn này cho thấy gì; chỉ dùng điều nghe, thấy được; cảnh quay ngày nay thì nói rõ "ngày nay"; không thêm sự kiện nằm ngoài đoạn.',
  ].join("\n");
}

export const VERIFY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    heard: { type: Type.STRING },
    seen: { type: Type.STRING },
    years: { type: Type.ARRAY, items: { type: Type.STRING } },
    askedAbout: { type: Type.STRING },
    mainSubject: { type: Type.STRING },
    sameFocus: { type: Type.BOOLEAN },
    samePeriod: { type: Type.BOOLEAN },
    matches: { type: Type.BOOLEAN },
    nature: { type: Type.STRING, enum: [...VIDEO_NATURES] },
    caption: { type: Type.STRING },
  },
  required: ["heard", "seen", "years", "askedAbout", "mainSubject", "sameFocus", "samePeriod", "matches", "nature", "caption"],
  propertyOrdering: ["heard", "seen", "years", "askedAbout", "mainSubject", "sameFocus", "samePeriod", "matches", "nature", "caption"],
};

export interface VerifyResult {
  heard: string;
  seen: string;
  years: number[];
  /** Trọng tâm câu hỏi theo AI kiểm định (nơi, sự kiện, người, tác phẩm). */
  askedAbout: string;
  mainSubject: string;
  /** Chủ đề chính của đoạn đúng là trọng tâm câu hỏi (không chỉ cùng thời kỳ). */
  sameFocus: boolean;
  /** Phần chính của đoạn kể đúng thời kỳ được hỏi (không phải chuyện thời khác ở cùng địa điểm). */
  samePeriod: boolean;
  matches: boolean;
  nature: VideoNature;
  caption: string;
}

export function parseVerify(raw: string): VerifyResult | null {
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const r = d as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  if (typeof r.matches !== "boolean" || typeof r.sameFocus !== "boolean" || typeof r.samePeriod !== "boolean" || !VIDEO_NATURES.includes(r.nature as VideoNature)) return null;
  const caption = str(r.caption, 300);
  if (!caption) return null;
  const years = Array.isArray(r.years)
    ? r.years
        .map((y) => (typeof y === "string" || typeof y === "number" ? String(y).match(/\d{2,4}/)?.[0] : undefined))
        .filter((y): y is string => !!y)
        .map(Number)
    : [];
  return {
    heard: str(r.heard, 600),
    seen: str(r.seen, 400),
    years,
    askedAbout: str(r.askedAbout, 200),
    mainSubject: str(r.mainSubject, 200),
    sameFocus: r.sameFocus,
    samePeriod: r.samePeriod,
    matches: r.matches,
    nature: r.nature as VideoNature,
    caption,
  };
}

/** Năm ≥ mốc này coi là thời nay (cảnh quay, lễ hội, khai quật ngày nay), không tính là chuyện đời sau. */
const MODERN_YEAR = 1900;

/**
 * Luật cứng sau bước kiểm định (không tin hoàn toàn vào AI): đoạn phải được xác nhận đúng chủ đề và đúng trọng tâm
 * câu hỏi, có nhắc tới trọng tâm của đề bài (focus: các nhóm tên riêng từ focusTerms, rỗng thì bỏ qua), lời bình
 * không nói về điều cần tránh, không nhắc năm đời sau của nhân vật (trừ năm thời nay).
 */
export function checkVerified(
  v: VerifyResult,
  brief: VideoBrief,
  presentYear: number,
  focus: string[][] = [],
): { ok: boolean; reason: string } {
  if (!v.matches) return { ok: false, reason: `kiểm định: không khớp (${v.mainSubject || "không rõ chủ đề"})` };
  if (!v.sameFocus) {
    return { ok: false, reason: `kiểm định: lệch trọng tâm (hỏi "${v.askedAbout || "?"}", đoạn nói về "${v.mainSubject || "?"}")` };
  }
  if (!v.samePeriod) return { ok: false, reason: `kiểm định: khác thời kỳ (${v.mainSubject || "?"})` };
  if (!mentionsAny(`${v.heard} ${v.seen} ${v.mainSubject} ${v.caption}`, focus)) {
    return { ok: false, reason: `lệch trọng tâm: đoạn không nhắc ${focus.map((g) => `"${g[0]}"`).join(" / ")} (nói về "${v.mainSubject || "?"}")` };
  }
  const said = syllables(`${v.heard} ${v.mainSubject}`).join(" ");
  const hit = brief.avoid.find((a) => hasPhrase(said, a));
  if (hit) return { ok: false, reason: `lời bình nhắc "${hit}" (cần tránh)` };
  const late = v.years.find((y) => y > presentYear && y < MODERN_YEAR && !brief.years.includes(String(y)));
  if (late) return { ok: false, reason: `lời bình nhắc năm ${late}, sau thời của nhân vật` };
  return { ok: true, reason: "" };
}
