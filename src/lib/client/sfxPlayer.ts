import { getSfxEnabled, markSfxUnlocked } from "@/lib/client/audioPrefs";

// Bộ phát tiếng hiệu ứng rồng gầm và tiếng lửa (Phase 10), dùng Web Audio API thuần.
// - Mặc định BẬT cho cả intro lẫn chuyển cảnh: intro chủ động thử phát ngay nếu trình duyệt cho phép;
//   nếu trình duyệt chặn tự phát lần đầu thì im lặng, không lỗi Console và không tải file tiếng (AC2, AC9).
// - Nạp sẵn bytes khi rê chuột / chạm / focus vào thẻ nhân vật để bấm vào là phát ngay ở mốc 0,0 s kể cả trên mạng xa.
// - Fade-out dứt khoát trước khi cảnh kết thúc để không vọng sang màn chat (AC1).

const ROAR_URL = "/am-thanh/rong-gam.mp3";
const FIRE_URL = "/am-thanh/lua-chay.mp3";

/** Mốc kịch bản rồng intro (khớp mayRong.ts): rồng rời logo 0,95 s, lửa đốt màn 2,50 s, kết thúc 4,60 s. */
const INTRO_ROAR_AT = 0.95;
const INTRO_FIRE_AT = 2.5;
const INTRO_FADE_AT = 4.0;
const INTRO_END_AT = 4.56;

interface ActiveGroup {
  master: GainNode;
  sources: AudioBufferSourceNode[];
}

let sharedCtx: AudioContext | null = null;
let rawLoad: Promise<{ roar: ArrayBuffer; fire: ArrayBuffer } | null> | null = null;
let bufferLoad: Promise<{ roar: AudioBuffer; fire: AudioBuffer } | null> | null = null;
let introGroup: ActiveGroup | null = null;
let enterGroup: ActiveGroup | null = null;
let enterGen = 0;
let introGen = 0;

function isReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Tạo hoặc lấy lại AudioContext dùng chung (gọi trong sự kiện bấm/chạm để mở khóa iOS Safari & Chrome Android). */
export function ensureAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === "closed") {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

/** Mở khóa AudioContext đồng bộ trong sự kiện chạm/bấm của người dùng (AC10). */
export function unlockAudioContext(): AudioContext | null {
  const ctx = ensureAudioContext();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

async function fetchArrayBuffer(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}

function loadRawBytes(): Promise<{ roar: ArrayBuffer; fire: ArrayBuffer } | null> {
  rawLoad ??= Promise.all([fetchArrayBuffer(ROAR_URL), fetchArrayBuffer(FIRE_URL)])
    .then(([roar, fire]) => ({ roar, fire }))
    .catch(() => {
      rawLoad = null;
      return null;
    });
  return rawLoad;
}

/**
 * Nạp trước 2 file tiếng hiệu ứng khi người dùng có ý định vào chat (rê chuột / chạm / focus thẻ nhân vật).
 * Không chạy lúc trang chủ mới tải nên giữ 0 request âm thanh cho Lighthouse (AC9), nhưng giúp chuyển cảnh phát ngay 0 ms.
 */
export function warmSfxBuffers(): void {
  if (!getSfxEnabled() || isReducedMotion()) return;
  void loadRawBytes();
}

function loadBuffers(ctx: AudioContext): Promise<{ roar: AudioBuffer; fire: AudioBuffer } | null> {
  bufferLoad ??= loadRawBytes()
    .then(async (raw) => {
      if (!raw) throw new Error("khong tai duoc am thanh");
      // Sao chép slice() vì decodeAudioData tách rời quyền sở hữu ArrayBuffer.
      const [roar, fire] = await Promise.all([
        ctx.decodeAudioData(raw.roar.slice(0)),
        ctx.decodeAudioData(raw.fire.slice(0)),
      ]);
      return { roar, fire };
    })
    .catch(() => {
      bufferLoad = null;
      return null;
    });
  return bufferLoad;
}

function stopGroup(group: ActiveGroup | null, fadeSec = 0): void {
  if (!group || !sharedCtx) return;
  const ctx = sharedCtx;
  const now = ctx.currentTime;
  try {
    group.master.gain.cancelScheduledValues(now);
    const cur = Math.max(0.0001, group.master.gain.value);
    group.master.gain.setValueAtTime(cur, now);
    if (fadeSec > 0.01) {
      group.master.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    } else {
      group.master.gain.setValueAtTime(0.0001, now);
    }
  } catch {
    // bỏ qua nếu node đã ngắt
  }
  const stopAt = now + Math.max(0, fadeSec) + 0.02;
  for (const s of group.sources) {
    try {
      s.stop(stopAt);
    } catch {
      // node đã dừng sẵn
    }
  }
}

/**
 * Kiểm tra sớm ở t = 0 của intro xem trình duyệt có cho phép tự phát tiếng hay không.
 * Nếu cho phép: nạp sẵn 2 file hiệu ứng ngay từ lúc hiện logo để rồng gầm đúng mốc 0,95 s không bị trễ.
 * Nếu bị chặn: trả false trong ≤ 80 ms, không tải file tiếng nào (giữ sạch AC2 & AC9).
 */
export async function probeIntroAutoplay(): Promise<boolean> {
  if (!getSfxEnabled() || isReducedMotion()) return false;
  const ctx = ensureAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 80)),
      ]);
    }
  } catch {
    return false;
  }
  if (ctx.state !== "running") return false;
  void loadBuffers(ctx);
  return true;
}

/**
 * Phát tiếng rồng + lửa cho cảnh intro, khớp mốc thời gian hiện tại của bộ máy rồng.
 * Luôn thử mở mặc định khi SFX đang bật:
 * - Nếu trình duyệt cho phép tự phát (hoặc gọi từ cử chỉ bấm nút loa): phát ngay lập tức.
 * - Nếu trình duyệt chặn tự phát: đợi tối đa 80 ms rồi im lặng hoàn toàn, không tải file tiếng, không lỗi Console.
 */
export async function playIntroSfx(
  getElapsedSec: () => number,
  rate: number,
  fromUserGesture: boolean,
): Promise<boolean> {
  if (!getSfxEnabled() || isReducedMotion()) return false;

  const ctx = ensureAudioContext();
  if (!ctx) return false;

  if (fromUserGesture) {
    markSfxUnlocked();
  }

  try {
    if (ctx.state === "suspended") {
      // Trên Chrome/Safari khi chặn tự phát, ctx.resume() có thể treo vô hạn nếu không kèm giới hạn chờ.
      const waitMs = fromUserGesture ? 400 : 80;
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, waitMs)),
      ]);
    }
  } catch {
    return false;
  }

  // Trình duyệt vẫn chặn tự phát: im lặng hoàn toàn, không fetch file tiếng.
  if (ctx.state !== "running") return false;

  const gen = ++introGen;
  stopGroup(introGroup, 0.05);
  introGroup = null;

  const bufs = await loadBuffers(ctx);
  if (!bufs || gen !== introGen || !getSfxEnabled()) return false;
  if (ctx.state !== "running") return false;

  const elapsed = getElapsedSec();
  if (elapsed >= INTRO_END_AT) return false;

  const safeRate = Math.max(0.5, rate);
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(1, now);

  // Giảm âm lượng mượt trước khi intro kết thúc.
  const fadeStartIn = Math.max(0, (INTRO_FADE_AT - elapsed) / safeRate);
  const endIn = Math.max(fadeStartIn + 0.08, (INTRO_END_AT - elapsed) / safeRate);
  master.gain.setValueAtTime(1, now + fadeStartIn);
  master.gain.linearRampToValueAtTime(0.0001, now + endIn);
  master.connect(ctx.destination);

  const sources: AudioBufferSourceNode[] = [];

  // 1. Tiếng rồng gầm khi rồng rời khỏi logo (0,95 s).
  const roarDelay = (INTRO_ROAR_AT - elapsed) / safeRate;
  if (roarDelay >= 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.72, now + roarDelay);
    g.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = bufs.roar;
    src.connect(g);
    src.start(now + roarDelay);
    src.stop(now + endIn + 0.02);
    sources.push(src);
  } else {
    const offset = -roarDelay;
    if (offset < bufs.roar.duration - 0.15) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.72, now + 0.06);
      g.connect(master);
      const src = ctx.createBufferSource();
      src.buffer = bufs.roar;
      src.connect(g);
      src.start(now, offset);
      src.stop(now + endIn + 0.02);
      sources.push(src);
    }
  }

  // 2. Tiếng lửa bùng khi rồng quét lửa đốt màn (2,50 s).
  const fireDelay = (INTRO_FIRE_AT - elapsed) / safeRate;
  if (fireDelay >= 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.8, now + fireDelay);
    g.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = bufs.fire;
    src.connect(g);
    src.start(now + fireDelay);
    src.stop(now + endIn + 0.02);
    sources.push(src);
  } else {
    const offset = -fireDelay;
    if (offset < bufs.fire.duration - 0.15) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.8, now + 0.06);
      g.connect(master);
      const src = ctx.createBufferSource();
      src.buffer = bufs.fire;
      src.connect(g);
      src.start(now, offset);
      src.stop(now + endIn + 0.02);
      sources.push(src);
    }
  }

  introGroup = { master, sources };
  return true;
}

export function stopIntroSfx(fadeSec = 0.14): void {
  introGen++;
  stopGroup(introGroup, fadeSec);
  introGroup = null;
}

/**
 * Phát tiếng rồng gầm + tiếng lửa khi rồng bay chuyển cảnh từ màn chính vào trò chuyện (~0,85–1,15 s).
 * Gọi đồng bộ ngay trong cú bấm/chạm vào thẻ nhân vật để mở khóa AudioContext trên cả desktop & mobile.
 */
export function playEnterSfx(): void {
  if (!getSfxEnabled() || isReducedMotion()) return;
  markSfxUnlocked();
  const ctx = unlockAudioContext();
  if (!ctx) return;

  const gen = ++enterGen;
  stopGroup(enterGroup, 0.03);
  enterGroup = null;

  void (async () => {
    try {
      if (ctx.state === "suspended") await ctx.resume();
    } catch {
      return;
    }
    if (gen !== enterGen || !getSfxEnabled() || ctx.state !== "running") return;

    const bufs = await loadBuffers(ctx);
    if (!bufs || gen !== enterGen || !getSfxEnabled() || ctx.state !== "running") return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.01, now);
    master.gain.linearRampToValueAtTime(1, now + 0.03);
    // Trần an toàn: tự nhỏ dần về 0 ở 1,15 s kể cả khi sự kiện open()/end bị trễ.
    master.gain.setValueAtTime(1, now + 0.8);
    master.gain.linearRampToValueAtTime(0.0001, now + 1.18);
    master.connect(ctx.destination);

    const gRoar = ctx.createGain();
    gRoar.gain.setValueAtTime(0.68, now);
    gRoar.connect(master);
    const roar = ctx.createBufferSource();
    roar.buffer = bufs.roar;
    roar.playbackRate.value = 1.15;
    roar.connect(gRoar);
    roar.start(now);
    roar.stop(now + 1.25);

    const gFire = ctx.createGain();
    gFire.gain.setValueAtTime(0.84, now);
    gFire.connect(master);
    const fire = ctx.createBufferSource();
    fire.buffer = bufs.fire;
    fire.connect(gFire);
    fire.start(now);
    fire.stop(now + 1.25);

    enterGroup = { master, sources: [roar, fire] };
  })();
}

/** Bắt đầu nhỏ dần tiếng chuyển cảnh khi lửa cháy mở màn chat (trước sự kiện "end"). */
export function fadeOutEnterSfx(fadeSec = 0.32): void {
  if (!enterGroup) return;
  stopGroup(enterGroup, fadeSec);
}

/** Dừng dứt điểm tiếng chuyển cảnh khi cảnh rồng kết thúc — đảm bảo không vọng sang màn chat (AC1). */
export function stopEnterSfx(): void {
  enterGen++;
  stopGroup(enterGroup, 0.04);
  enterGroup = null;
}

/** Dừng mọi tiếng hiệu ứng ngay lập tức (khi người dùng tắt nút tiếng hiệu ứng). */
export function stopAllSfx(): void {
  stopIntroSfx(0.04);
  stopEnterSfx();
}
