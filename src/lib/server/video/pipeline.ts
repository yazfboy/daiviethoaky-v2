import "server-only";

import { getCharacter } from "@/lib/characters";
import { PRESENT_YEAR, TOPICS } from "@/lib/media/catalog";
import { formatClock } from "@/lib/media/video";
import { aliasesOf, focusTerms, lacksDiacritics, syllables } from "@/lib/media/videoText";
import type { VideoClip } from "@/lib/media/types";
import type { VideoBrief } from "@/lib/videoProtocol";
import type { KeyPool } from "@/lib/server/keyPool";
import { cacheKey, getVideoCache, type VideoCutCache } from "@/lib/server/video/videoCache";
import { getVideoIndex, type IndexedVideo, type VideoIndex } from "@/lib/server/video/videoIndex";
import {
  buildCutPrompt,
  buildVerifyPrompt,
  callVideoModel,
  checkVerified,
  CUT_SCHEMA,
  geminiVideoCall,
  getVerifyModel,
  getVideoFallbackModel,
  getVideoModel,
  newCallStats,
  normalizeClip,
  parseCut,
  parseVerify,
  VERIFY_SCHEMA,
  type CallStats,
  type VideoModelCall,
} from "@/lib/server/video/videoAi";
import { logExcerpt } from "@/lib/server/requestGuard";

// TÌM VÀ CẮT VIDEO LÚC NGƯỜI DÙNG HỎI (Phase 4). Một lượt:
//   1. Bộ nhớ đệm: đề bài đã có kết quả thì trả ngay (không gọi AI).
//   2. Tìm trong chỉ mục kênh chính chủ (không gọi YouTube API, không gọi AI) → tối đa 5 video ứng viên.
//   3. Với tối đa 2 video tốt nhất: kiểm video còn tồn tại / cho nhúng (oEmbed, không tốn quota) → AI xem cả video
//      và cắt một đoạn 15–90 giây → AI xem riêng đoạn đó để kiểm định (đúng chủ đề, đúng thời kỳ, đúng trọng tâm câu
//      hỏi) → luật cứng trong code (có nhắc trọng tâm của đề bài, không nhắc điều cần tránh hay năm đời sau,
//      chú thích đủ dấu tiếng Việt). Đoạn đầu tiên qua hết các bước thì dùng.
//   4. Không đoạn nào đạt: trả null (trình duyệt giữ ảnh như Phase 3 nếu có).
// Mỗi video thử tối đa 2 lần gọi AI (cắt + kiểm định), không kể lần thử lại khi khóa hoặc model lỗi.
// Mọi lỗi đều thành "không có video"; lời thoại không bị ảnh hưởng (chạy ở endpoint riêng).

export function isVideoEnabled(): boolean {
  return !/^(false|0|off|no)$/i.test(process.env.VIDEO_ENABLED?.trim() ?? "");
}

export type EmbedStatus = "ok" | "blocked" | "gone" | "unknown";

/** oEmbed của YouTube: 200 = còn và cho nhúng, 401/403 = chặn nhúng, 400/404 = không tồn tại / riêng tư. */
export async function checkEmbed(videoId: string, signal?: AbortSignal): Promise<EmbedStatus> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 3_000);
  const onAbort = () => ac.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const res = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "DaiVietHoaKy/0.4 (educational prototype)" } });
    if (res.ok) return "ok";
    if (res.status === 401 || res.status === 403) return "blocked";
    if (res.status === 400 || res.status === 404) return "gone";
    return "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export interface FindClipOptions {
  characterId: string;
  question: string;
  brief: VideoBrief;
  signal?: AbortSignal;
  /** Phụ thuộc thay được trong test. */
  index?: VideoIndex | null;
  cache?: VideoCutCache;
  call?: VideoModelCall;
  pool?: KeyPool;
  model?: string;
  /** Model dự phòng cho lần gọi thứ 2 trở đi; null = không dự phòng. Mặc định lấy từ môi trường. */
  fallbackModel?: string | null;
  /** Model của bước kiểm định (khác model cắt). Mặc định lấy từ môi trường. */
  verifyModel?: string;
  embedCheck?: (videoId: string, signal?: AbortSignal) => Promise<EmbedStatus>;
  enabled?: boolean;
  /** Số video ứng viên tối đa được AI xem (mỗi video: 1 lần cắt + 1 lần kiểm định). */
  maxCandidates?: number;
  overallTimeoutMs?: number;
  cutTimeoutMs?: number;
  verifyTimeoutMs?: number;
}

export interface FindClipOutcome {
  clip: VideoClip | null;
  reason: string;
  source: "cache" | "ai" | "disabled" | "no-index" | "no-candidate" | "error";
  ms: number;
  /** Tổng số lần gửi yêu cầu tới AI, kể cả lần thử lại. */
  aiCalls: number;
  /** Trong aiCalls, số lần thử lại do khóa hoặc model lỗi, quá giờ. */
  retries: number;
  promptTokens: number;
  /** Mã các video đã cho AI xem. */
  tried: string[];
  model?: string;
  verifyModel?: string;
  /** Lỗi từng lần gọi AI (khóa, loại lỗi), không có giá trị khóa. */
  errors: string[];
}

export async function findVideoClip(opts: FindClipOptions): Promise<FindClipOutcome> {
  const t0 = Date.now();
  const stats: CallStats = newCallStats();
  const tried: string[] = [];
  const steps: string[] = [];
  const done = (o: Pick<FindClipOutcome, "clip" | "reason" | "source"> & { model?: string; verifyModel?: string }): FindClipOutcome => ({
    ...o,
    ms: Date.now() - t0,
    aiCalls: stats.calls,
    retries: stats.retries,
    promptTokens: stats.promptTokens,
    tried,
    errors: stats.errors,
  });

  if (!(opts.enabled ?? isVideoEnabled())) {
    return done({ clip: null, reason: "phần video đang tắt (VIDEO_ENABLED=false)", source: "disabled" });
  }
  const present = PRESENT_YEAR[opts.characterId as keyof typeof PRESENT_YEAR];
  const name = getCharacter(opts.characterId)?.name;
  if (present === undefined || !name) return done({ clip: null, reason: "nhân vật không hợp lệ", source: "error" });

  const index = opts.index !== undefined ? opts.index : getVideoIndex();
  const cache = opts.cache ?? getVideoCache();
  const key = cacheKey(opts.characterId, opts.brief);
  const hit = cache.get(key);
  // Kết quả có video thì dùng lại; kết quả "không tìm được" chỉ dùng lại khi chỉ mục chưa được dựng lại.
  if (hit && (hit.clip || hit.indexVersion === index?.version)) {
    return done({ clip: hit.clip, reason: `bộ nhớ đệm: ${hit.reason}`, source: "cache" });
  }

  if (!index || index.size === 0) {
    return done({ clip: null, reason: "chưa có chỉ mục video (chạy npm run video:index)", source: "no-index" });
  }
  const candidates = index.search(opts.brief, { limit: 5 });
  if (candidates.length === 0) {
    cache.set(key, null, "không có video ứng viên trong chỉ mục", index.version);
    return done({ clip: null, reason: "không có video ứng viên trong chỉ mục", source: "no-candidate" });
  }

  const call = opts.call ?? geminiVideoCall;
  const model = opts.model ?? getVideoModel();
  const fallbackModel = opts.fallbackModel !== undefined ? opts.fallbackModel : getVideoFallbackModel();
  const verifyModel = opts.verifyModel ?? getVerifyModel();
  const embedCheck = opts.embedCheck ?? checkEmbed;
  const maxCandidates = opts.maxCandidates ?? 2;
  const deadline = t0 + (opts.overallTimeoutMs ?? 45_000);
  // Cắt một video 15 phút thường mất 8–15 giây; quá 20 giây coi như treo, đổi khóa thử lại.
  const cutTimeoutMs = opts.cutTimeoutMs ?? 20_000;
  const verifyTimeoutMs = opts.verifyTimeoutMs ?? 12_000;
  // Trọng tâm của đề bài (tên nơi, sự kiện, người được hỏi): đoạn cắt phải nhắc tới, không chỉ cùng thời kỳ.
  // Trọng tâm do đạo diễn ghi (brief.focus) cộng tên riêng trong câu tìm; bỏ tên của chính nhân vật.
  const own = new Set(aliasesOf(name));
  const asked = (opts.brief.focus ?? []).filter((f) => !own.has(syllables(f).join(" ")));
  const focus = [...focusTerms(opts.brief.query, name), ...(asked.length ? [asked] : [])];
  let hadInfraError = false;

  for (const { video } of candidates) {
    if (tried.length >= maxCandidates || opts.signal?.aborted) break;
    if (deadline - Date.now() < 6_000) {
      steps.push("hết thời gian");
      hadInfraError = true;
      break;
    }
    const embed = await embedCheck(video.id, opts.signal);
    if (embed === "gone") {
      steps.push(`${video.id}: video không còn`);
      continue;
    }
    const embeddable = embed === "ok" ? true : embed === "blocked" ? false : video.embeddable !== false;
    tried.push(video.id);

    const ctx = {
      characterName: name,
      presentYear: present,
      question: opts.question,
      brief: opts.brief,
      video: { title: video.title, channel: video.channel, durationSec: video.durationSec },
    };
    const callOpts = { call, pool: opts.pool, model, fallbackModel, signal: opts.signal, stats, deadline };

    const rawCut = await callVideoModel(
      { videoId: video.id, fps: 0.5, prompt: buildCutPrompt(ctx), schema: CUT_SCHEMA },
      { ...callOpts, timeoutMs: cutTimeoutMs },
    );
    if (rawCut === null) {
      hadInfraError = true;
      steps.push(`${video.id}: AI cắt lỗi (${stats.errors.at(-1) ?? "hết giờ"})`);
      continue;
    }
    const cut = parseCut(rawCut);
    if (!cut) {
      steps.push(`${video.id}: AI cắt trả dữ liệu sai`);
      continue;
    }
    if (!cut.found) {
      steps.push(`${video.id}: không có đoạn hợp${cut.reason ? ` (${cut.reason})` : ""}`);
      continue;
    }
    const range = normalizeClip(cut.start, cut.end, video.durationSec);
    if (!range) {
      steps.push(`${video.id}: mốc cắt nằm ngoài video`);
      continue;
    }
    const span = `${formatClock(range.start)}–${formatClock(range.end)}`;
    if (deadline - Date.now() < 3_000) {
      steps.push(`${video.id} ${span}: hết thời gian kiểm định`);
      hadInfraError = true;
      break;
    }

    const rawVer = await callVideoModel(
      { videoId: video.id, clip: range, fps: 1, prompt: buildVerifyPrompt({ ...ctx, clip: range }), schema: VERIFY_SCHEMA },
      { ...callOpts, model: verifyModel, fallbackModel: null, timeoutMs: verifyTimeoutMs },
    );
    if (rawVer === null) {
      hadInfraError = true;
      steps.push(`${video.id} ${span}: AI kiểm định lỗi (${stats.errors.at(-1) ?? "hết giờ"})`);
      continue;
    }
    const verdict = parseVerify(rawVer);
    if (!verdict) {
      steps.push(`${video.id} ${span}: kiểm định trả dữ liệu sai`);
      continue;
    }
    const check = checkVerified(verdict, opts.brief, present, focus);
    if (!check.ok) {
      steps.push(`${video.id} ${span}: ${check.reason}`);
      continue;
    }
    const caption = pickCaption(verdict, opts.brief.topicId);
    if (!caption) {
      steps.push(`${video.id} ${span}: chú thích AI viết bị mất dấu, không sửa được`);
      continue;
    }

    const clip: VideoClip = {
      kind: "video",
      videoId: video.id,
      start: range.start,
      end: range.end,
      nature: verdict.nature,
      caption: caption.text,
      channel: video.channel,
      title: video.title,
      embeddable,
    };
    const reason = `${video.id} ${span} · ${verdict.mainSubject}${caption.fixed ? " · chú thích AI mất dấu, đã thay" : ""}`;
    cache.set(key, clip, reason);
    return done({ clip, reason, source: "ai", model, verifyModel });
  }

  if (opts.signal?.aborted) return done({ clip: null, reason: "đã hủy", source: "error", model, verifyModel });
  const reason = steps.join("; ") || "không có đoạn nào đạt kiểm định";
  // Lỗi hạ tầng (hết hạn mức, mạng, treo, hết thời gian trước khi xem hết ứng viên) không nói gì về đề bài:
  // không ghi "không tìm được" vào bộ nhớ đệm để lần sau thử lại.
  if (!hadInfraError) cache.set(key, null, reason, index.version);
  return done({ clip: null, reason, source: hadInfraError && tried.length > 0 ? "error" : "ai", model, verifyModel });
}

const asSentence = (s: string) => {
  const t = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?…]$/.test(t) ? t : `${t}.`;
};

/**
 * Chú thích hiện cho người dùng phải đủ dấu tiếng Việt. AI đôi khi trả chữ không dấu: khi đó thay bằng chủ đề chính
 * AI vừa nêu (nếu đủ dấu và đủ dài), hoặc tên chủ đề trong kho ảnh (do người viết). Không sửa được thì trả null để
 * bỏ video đó. Không gọi thêm AI (mỗi video chỉ 1 lần cắt + 1 lần kiểm định).
 */
export function pickCaption(
  v: { caption: string; mainSubject: string },
  topicId?: string,
): { text: string; fixed: boolean } | null {
  if (!lacksDiacritics(v.caption)) return { text: v.caption, fixed: false };
  const subject = v.mainSubject.trim();
  if (syllables(subject).length >= 3 && !lacksDiacritics(subject)) return { text: asSentence(subject), fixed: true };
  const topic = topicId ? TOPICS.find((t) => t.id === topicId) : undefined;
  if (topic) return { text: `Đoạn video về chủ đề: ${asSentence(topic.title)}`, fixed: true };
  return null;
}

/** Một dòng log cho QA soát từng lượt tìm video. Không ghi khóa, chỉ trích ngắn câu hỏi. */
export function formatVideoLog(characterId: string, question: string, brief: VideoBrief, o: FindClipOutcome): string {
  // Bản public (Render) không ghi lời người dùng vào log: xem logExcerpt.
  const excerpt = logExcerpt(question);
  const result = o.clip
    ? `VIDEO ${o.clip.videoId} ${formatClock(o.clip.start)}–${formatClock(o.clip.end)} (${o.clip.nature}${o.clip.embeddable ? "" : ", không cho nhúng"})`
    : "KHÔNG VIDEO";
  const extra = [
    `${(o.ms / 1000).toFixed(1).replace(".", ",")} s`,
    o.source === "cache"
      ? "bộ nhớ đệm, 0 lần gọi AI"
      : `${o.aiCalls - o.retries} lần gọi AI${o.retries ? ` + ${o.retries} lần thử lại do khóa hoặc model lỗi` : ""}`,
    o.promptTokens ? `${Math.round(o.promptTokens / 1000)}k token` : "",
    o.model && o.aiCalls ? `model cắt ${o.model}${o.verifyModel ? `, kiểm định ${o.verifyModel}` : ""}` : "",
    o.errors.length ? `lỗi: ${o.errors.join(", ")}` : "",
  ].filter(Boolean);
  return `[video] ${characterId} · "${excerpt}" · tìm "${brief.query}" → ${result} · ${o.reason} · ${extra.join(" · ")}`;
}

export type { IndexedVideo };
