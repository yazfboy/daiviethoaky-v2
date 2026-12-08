import type { CharacterId } from "@/lib/characters";
import { ensureAudioContext, unlockAudioContext } from "@/lib/client/sfxPlayer";
import { extractSpeakChunks, normalizeForTts } from "@/lib/ttsNormalize";
import { TTS_CHARACTER_RATE, TTS_GREETING_URLS, TTS_MAX_CHARS, TTS_SAMPLE_RATE } from "@/lib/ttsProtocol";

// Bộ phát giọng đọc nhân vật (Phase 10):
// - Bảo đảm mỗi lúc chỉ có duy nhất một tiếng đọc (AC6).
// - Đọc từng câu song song với luồng chữ đang chạy; stream PCM 24 kHz trực tiếp qua Web Audio API
//   (bắt đầu phát ngay từ gói âm thanh đầu tiên, chạy ổn định cả trên Chrome Android lẫn Safari iOS).
// - Lưu đệm các lượt đã phát xong trong phiên (LRU 15 lượt) để bấm "Nghe lại" không gọi /api/tts lần nữa (AC6).
// - Lời chào mở đầu phát từ file tĩnh /am-thanh/chao/<id>.mp3, tuyệt đối không gọi /api/tts (AC7).
// - Dịch vụ lỗi / hết hạn mức / vượt tần suất: dừng đọc im lặng, bật dấu "Giọng đọc tạm nghỉ" (AC8).

export const GREETING_TURN_ID = "__greeting__";
const MAX_CACHED_TURNS = 15;
/** Gom tối thiểu ~100 ms âm thanh (2400 mẫu = 4800 byte) trước khi lập lịch phát một node để tránh lách tách. */
const MIN_CHUNK_BYTES = 4800;

export interface VoiceSnapshot {
  /** Mã lượt đang tải hoặc đang đọc (null nếu đang rảnh). */
  activeTurnId: string | null;
  status: "idle" | "loading" | "playing";
  /** Hiện dấu nhỏ "Giọng đọc tạm nghỉ" khi /api/tts lỗi hoặc hết hạn mức. */
  pausedNotice: boolean;
  /** Phiên bản cache (tăng mỗi khi có lượt mới vào cache để nút "Nghe lại" cập nhật). */
  cacheVersion: number;
}

interface CachedTurn {
  samples: Float32Array;
  sampleRate: number;
  characterId: CharacterId;
}

interface TurnStreamSession {
  id: number;
  turnId: string;
  characterId: CharacterId;
  sentOffset: number;
  finalized: boolean;
  queue: string[];
  aborted: boolean;
  failed: boolean;
  ac: AbortController;
  pcmParts: Float32Array[];
  sampleRate: number;
  totalSamples: number;
  pumping: boolean;
  nextPlayTime: number;
  activeSources: Set<AudioBufferSourceNode>;
  startedPlaying: boolean;
  /** Các lời hứa tải trước (tối đa 1 đoạn kế tiếp để nối câu không khựng). */
  prefetched: Map<string, Promise<Response>>;
}

const listeners = new Set<() => void>();
const turnCache = new Map<string, CachedTurn>();
const greetingCache = new Map<CharacterId, Promise<AudioBuffer | null>>();

let sessionSeq = 0;
let activeSession: TurnStreamSession | null = null;
let activeReplayNodes: Set<AudioBufferSourceNode> = new Set();
let activeReplayGen = 0;

let snapshot: VoiceSnapshot = {
  activeTurnId: null,
  status: "idle",
  pausedNotice: false,
  cacheVersion: 0,
};

const SERVER_SNAPSHOT: VoiceSnapshot = {
  activeTurnId: null,
  status: "idle",
  pausedNotice: false,
  cacheVersion: 0,
};

function setSnapshot(patch: Partial<VoiceSnapshot>): void {
  const next: VoiceSnapshot = { ...snapshot, ...patch };
  if (
    next.activeTurnId === snapshot.activeTurnId &&
    next.status === snapshot.status &&
    next.pausedNotice === snapshot.pausedNotice &&
    next.cacheVersion === snapshot.cacheVersion
  ) {
    return;
  }
  snapshot = next;
  for (const fn of listeners) fn();
}

export function getVoiceSnapshot(): VoiceSnapshot {
  return snapshot;
}

export function getServerVoiceSnapshot(): VoiceSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribeVoice(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function hasCachedTurnAudio(turnId: string): boolean {
  return turnCache.has(turnId);
}

function putTurnCache(turnId: string, entry: CachedTurn): void {
  if (turnCache.has(turnId)) turnCache.delete(turnId);
  turnCache.set(turnId, entry);
  while (turnCache.size > MAX_CACHED_TURNS) {
    const oldest = turnCache.keys().next().value;
    if (oldest !== undefined) turnCache.delete(oldest);
    else break;
  }
  setSnapshot({ cacheVersion: snapshot.cacheVersion + 1 });
}

function stopReplayNodes(): void {
  activeReplayGen++;
  for (const node of activeReplayNodes) {
    try {
      node.onended = null;
      node.stop();
    } catch {
      // bỏ qua
    }
  }
  activeReplayNodes.clear();
}

function stopSessionInternal(): void {
  if (!activeSession) return;
  const s = activeSession;
  activeSession = null;
  s.aborted = true;
  s.ac.abort();
  for (const node of s.activeSources) {
    try {
      node.onended = null;
      node.stop();
    } catch {
      // bỏ qua
    }
  }
  s.activeSources.clear();
}

/** Dừng ngay mọi tiếng đọc đang phát và hủy mọi yêu cầu /api/tts đang chạy (AC6). */
export function stopVoice(opts: { clearPaused?: boolean } = {}): void {
  sessionSeq++;
  stopSessionInternal();
  stopReplayNodes();
  setSnapshot({
    activeTurnId: null,
    status: "idle",
    ...(opts.clearPaused ? { pausedNotice: false } : {}),
  });
}

function pcm16ToFloat32(bytes: Uint8Array): Float32Array {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

function concatFloat32(parts: Float32Array[], totalLen: number): Float32Array {
  const out = new Float32Array(totalLen);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function schedulePcmSamples(
  ctx: AudioContext,
  session: TurnStreamSession,
  samples: Float32Array,
  sampleRate: number,
): void {
  if (session.aborted || samples.length === 0) return;
  const rate = TTS_CHARACTER_RATE[session.characterId] ?? 1.0;
  const audioBuf = ctx.createBuffer(1, samples.length, sampleRate);
  audioBuf.getChannelData(0).set(samples);

  const src = ctx.createBufferSource();
  src.buffer = audioBuf;
  src.playbackRate.value = rate;
  src.connect(ctx.destination);

  const now = ctx.currentTime;
  const startAt = Math.max(now + 0.03, session.nextPlayTime);
  session.nextPlayTime = startAt + audioBuf.duration / rate;
  session.activeSources.add(src);

  if (!session.startedPlaying) {
    session.startedPlaying = true;
    setSnapshot({ activeTurnId: session.turnId, status: "playing", pausedNotice: false });
  }

  src.onended = () => {
    session.activeSources.delete(src);
    checkSessionFinished(session);
  };
  src.start(startAt);
}

function checkSessionFinished(session: TurnStreamSession): void {
  if (session.aborted || activeSession !== session) return;
  if (!session.pumping && session.finalized && session.queue.length === 0 && session.activeSources.size === 0) {
    if (!session.failed && session.totalSamples > 0) {
      putTurnCache(session.turnId, {
        samples: concatFloat32(session.pcmParts, session.totalSamples),
        sampleRate: session.sampleRate,
        characterId: session.characterId,
      });
    }
    activeSession = null;
    setSnapshot({ activeTurnId: null, status: "idle" });
  }
}

function fetchTtsChunk(characterId: CharacterId, text: string, signal: AbortSignal): Promise<Response> {
  return fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ characterId, text }),
    signal,
  });
}

async function pumpSession(session: TurnStreamSession): Promise<void> {
  if (session.pumping || session.aborted || activeSession !== session) return;
  session.pumping = true;

  const ctx = ensureAudioContext();
  if (!ctx) {
    session.failed = true;
    session.pumping = false;
    stopSessionInternal();
    setSnapshot({ activeTurnId: null, status: "idle", pausedNotice: true });
    return;
  }

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  } catch {
    session.pumping = false;
    stopSessionInternal();
    setSnapshot({ activeTurnId: null, status: "idle" });
    return;
  }

  if (ctx.state !== "running") {
    // Trình duyệt chặn tự phát: dừng êm, không hiện báo lỗi dịch vụ.
    session.pumping = false;
    stopSessionInternal();
    setSnapshot({ activeTurnId: null, status: "idle" });
    return;
  }

  while (!session.aborted && activeSession === session && session.queue.length > 0) {
    const rawChunk = session.queue.shift()!;
    const cleaned = normalizeForTts(rawChunk, session.characterId).slice(0, TTS_MAX_CHARS).trim();
    if (!cleaned) continue;

    // Tải trước tối đa 1 đoạn kế tiếp song song để nối câu mượt.
    const peekNext = session.queue[0];
    if (peekNext && !session.prefetched.has(peekNext)) {
      const nextClean = normalizeForTts(peekNext, session.characterId).slice(0, TTS_MAX_CHARS).trim();
      if (nextClean) {
        session.prefetched.set(peekNext, fetchTtsChunk(session.characterId, nextClean, session.ac.signal));
      }
    }

    let res: Response;
    try {
      const existing = session.prefetched.get(rawChunk);
      session.prefetched.delete(rawChunk);
      res = await (existing ?? fetchTtsChunk(session.characterId, cleaned, session.ac.signal));
    } catch {
      if (session.aborted) break;
      session.failed = true;
      session.queue.length = 0;
      setSnapshot({ pausedNotice: true });
      break;
    }

    if (session.aborted || activeSession !== session) break;

    if (!res.ok || !res.body) {
      session.failed = true;
      session.queue.length = 0;
      setSnapshot({ pausedNotice: true });
      break;
    }

    const srHeader = Number(res.headers.get("X-Tts-Sample-Rate"));
    if (Number.isFinite(srHeader) && srHeader >= 8000) {
      session.sampleRate = srHeader;
    }

    const reader = res.body.getReader();
    let pending = new Uint8Array(0);
    let receivedAny = false;

    const flushPending = (forceAll: boolean) => {
      const usable = pending.byteLength - (pending.byteLength % 2);
      if (usable === 0) return;
      if (!forceAll && usable < MIN_CHUNK_BYTES) return;
      const toDecode = pending.subarray(0, usable);
      pending = pending.slice(usable);
      const samples = pcm16ToFloat32(toDecode);
      session.pcmParts.push(samples);
      session.totalSamples += samples.length;
      receivedAny = true;
      schedulePcmSamples(ctx, session, samples, session.sampleRate);
    };

    try {
      while (!session.aborted && activeSession === session) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          const merged = new Uint8Array(pending.byteLength + value.byteLength);
          merged.set(pending, 0);
          merged.set(value, pending.byteLength);
          pending = merged;
          flushPending(false);
        }
      }
      if (!session.aborted && activeSession === session) {
        flushPending(true);
      }
    } catch {
      if (!session.aborted) {
        session.failed = true;
        session.queue.length = 0;
        setSnapshot({ pausedNotice: true });
      }
      break;
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // bỏ qua
      }
    }

    if (!receivedAny && !session.aborted) {
      session.failed = true;
      session.queue.length = 0;
      setSnapshot({ pausedNotice: true });
      break;
    }
  }

  session.pumping = false;
  if (session.failed && session.activeSources.size === 0 && activeSession === session) {
    activeSession = null;
    setSnapshot({ activeTurnId: null, status: "idle", pausedNotice: true });
    return;
  }
  checkSessionFinished(session);
}

/** Bắt đầu một phiên đọc song song cho lượt đáp đang chạy chữ. */
export function beginTurnStream(turnId: string, characterId: CharacterId): void {
  stopVoice({ clearPaused: true });
  const id = ++sessionSeq;
  activeSession = {
    id,
    turnId,
    characterId,
    sentOffset: 0,
    finalized: false,
    queue: [],
    aborted: false,
    failed: false,
    ac: new AbortController(),
    pcmParts: [],
    sampleRate: TTS_SAMPLE_RATE,
    totalSamples: 0,
    pumping: false,
    nextPlayTime: 0,
    activeSources: new Set(),
    startedPlaying: false,
    prefetched: new Map(),
  };
  setSnapshot({ activeTurnId: turnId, status: "loading", pausedNotice: false });
}

/** Đẩy phần chữ đã hiện (đã làm sạch) vào phiên đọc đang mở; tự tách câu đầu để đọc ngay. */
export function pushTurnText(turnId: string, fullText: string, final: boolean): void {
  const s = activeSession;
  if (!s || s.turnId !== turnId || s.aborted) return;

  const { chunks, nextOffset } = extractSpeakChunks(fullText, s.sentOffset, final);
  s.sentOffset = nextOffset;
  if (chunks.length > 0) {
    s.queue.push(...chunks);
  }
  if (final) {
    s.finalized = true;
  }

  if (s.queue.length > 0 && !s.failed) {
    void pumpSession(s);
  } else if (final && !s.pumping && s.activeSources.size === 0) {
    checkSessionFinished(s);
  }
}

function playBufferDirectly(
  turnId: string,
  characterId: CharacterId,
  buffer: AudioBuffer,
  applyRate: boolean,
): boolean {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== "running") return false;

  const gen = ++activeReplayGen;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  if (applyRate) {
    src.playbackRate.value = TTS_CHARACTER_RATE[characterId] ?? 1.0;
  }
  src.connect(ctx.destination);
  activeReplayNodes.add(src);
  setSnapshot({ activeTurnId: turnId, status: "playing", pausedNotice: false });

  src.onended = () => {
    activeReplayNodes.delete(src);
    if (gen === activeReplayGen && activeReplayNodes.size === 0) {
      setSnapshot({ activeTurnId: null, status: "idle" });
    }
  };
  src.start();
  return true;
}

/**
 * Phát lời chào mở đầu từ file thu sẵn (/am-thanh/chao/<id>.mp3), KHÔNG gọi /api/tts (AC7).
 * `fromUserGesture = false`: chỉ phát nếu trình duyệt cho phép, im lặng nếu bị chặn.
 */
export async function playGreetingVoice(characterId: CharacterId, fromUserGesture: boolean): Promise<boolean> {
  stopVoice({ clearPaused: fromUserGesture });
  const gen = ++activeReplayGen;

  const ctx = fromUserGesture ? unlockAudioContext() : ensureAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") await ctx.resume();
  } catch {
    return false;
  }
  if (ctx.state !== "running" || gen !== activeReplayGen) return false;

  setSnapshot({ activeTurnId: GREETING_TURN_ID, status: "loading" });

  let load = greetingCache.get(characterId);
  if (!load) {
    const url = TTS_GREETING_URLS[characterId];
    load = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .catch(() => {
        greetingCache.delete(characterId);
        return null;
      });
    greetingCache.set(characterId, load);
  }

  const buf = await load;
  if (!buf || gen !== activeReplayGen || ctx.state !== "running") {
    if (gen === activeReplayGen) setSnapshot({ activeTurnId: null, status: "idle" });
    return false;
  }

  return playBufferDirectly(GREETING_TURN_ID, characterId, buf, true);
}

/**
 * Nghe hoặc nghe lại một lời đáp cụ thể (AC6):
 * - Dừng mọi tiếng đọc khác ngay lập tức.
 * - Nếu lượt đã có trong bộ nhớ đệm: phát ngay KHÔNG gọi /api/tts.
 * - Nếu chưa có (vd lượt cũ từ lịch sử hoặc lúc trả lời công tắc giọng đang tắt): gọi /api/tts theo câu và lưu đệm.
 */
export async function playOrReplayTurn(turnId: string, characterId: CharacterId, text: string): Promise<void> {
  if (turnId === GREETING_TURN_ID) {
    await playGreetingVoice(characterId, true);
    return;
  }

  unlockAudioContext();
  const cached = turnCache.get(turnId);
  if (cached) {
    stopVoice({ clearPaused: true });
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === "suspended") await ctx.resume();
    } catch {
      return;
    }
    if (ctx.state !== "running") return;
    const buf = ctx.createBuffer(1, cached.samples.length, cached.sampleRate);
    buf.getChannelData(0).set(cached.samples);
    playBufferDirectly(turnId, cached.characterId, buf, true);
    return;
  }

  beginTurnStream(turnId, characterId);
  pushTurnText(turnId, text, true);
}
