// Lưu lựa chọn âm thanh độc lập của người dùng trong trình duyệt (Phase 10).
// - Tiếng hiệu ứng (rồng gầm, tiếng lửa): mặc định BẬT (file tĩnh, không tốn hạn mức API).
// - Giọng đọc nhân vật (TTS): mặc định TẮT để bảo vệ hạn mức miễn phí và tránh phát tiếng bất ngờ.

export const SFX_STORAGE_KEY = "dvhk-sfx";
export const TTS_STORAGE_KEY = "dvhk-tts";
export const SFX_UNLOCKED_KEY = "dvhk-sfx-unlocked";

export interface AudioPrefsSnapshot {
  sfx: boolean;
  tts: boolean;
}

const listeners = new Set<() => void>();
let cached: AudioPrefsSnapshot | null = null;
const SERVER_SNAPSHOT: AudioPrefsSnapshot = { sfx: true, tts: false };

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const v = window.localStorage.getItem(key);
    if (v === "1" || v === "true") return true;
    if (v === "0" || v === "false") return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function writeBool(key: string, val: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, val ? "1" : "0");
  } catch {
    // Trình duyệt khóa bộ nhớ (ẩn danh chặt): giữ trạng thái trong phiên hiện tại.
  }
}

function emit(): void {
  for (const fn of listeners) fn();
}

export function getSfxEnabled(): boolean {
  return readBool(SFX_STORAGE_KEY, true);
}

export function getTtsEnabled(): boolean {
  return readBool(TTS_STORAGE_KEY, false);
}

export function hasSfxUnlockedBefore(): boolean {
  return readBool(SFX_UNLOCKED_KEY, false);
}

export function markSfxUnlocked(): void {
  writeBool(SFX_UNLOCKED_KEY, true);
}

export function getAudioPrefsSnapshot(): AudioPrefsSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const sfx = getSfxEnabled();
  const tts = getTtsEnabled();
  if (!cached || cached.sfx !== sfx || cached.tts !== tts) {
    cached = { sfx, tts };
  }
  return cached;
}

export function getServerAudioPrefsSnapshot(): AudioPrefsSnapshot {
  return SERVER_SNAPSHOT;
}

export function setSfxEnabled(on: boolean): void {
  writeBool(SFX_STORAGE_KEY, on);
  if (on) markSfxUnlocked();
  cached = { sfx: on, tts: getTtsEnabled() };
  emit();
}

export function setTtsEnabled(on: boolean): void {
  writeBool(TTS_STORAGE_KEY, on);
  cached = { sfx: getSfxEnabled(), tts: on };
  emit();
}

export function subscribeAudioPrefs(fn: () => void): () => void {
  listeners.add(fn);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(fn);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === SFX_STORAGE_KEY || e.key === TTS_STORAGE_KEY) {
      cached = null;
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}
