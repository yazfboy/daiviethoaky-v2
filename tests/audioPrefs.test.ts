import { beforeEach, describe, expect, it } from "vitest";
import {
  getSfxEnabled,
  getTtsEnabled,
  setSfxEnabled,
  setTtsEnabled,
  SFX_STORAGE_KEY,
  TTS_STORAGE_KEY,
} from "@/lib/client/audioPrefs";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  clear() {
    this.map.clear();
  }
}

describe("audioPrefs", () => {
  const storage = new MemoryStorage();

  beforeEach(() => {
    storage.clear();
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: storage,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
      configurable: true,
      writable: true,
    });
  });

  it("mặc định bật tiếng hiệu ứng và tắt giọng đọc", () => {
    expect(getSfxEnabled()).toBe(true);
    expect(getTtsEnabled()).toBe(false);
  });

  it("lưu độc lập tiếng hiệu ứng và giọng đọc vào localStorage", () => {
    setSfxEnabled(false);
    expect(getSfxEnabled()).toBe(false);
    expect(getTtsEnabled()).toBe(false);
    expect(storage.getItem(SFX_STORAGE_KEY)).toBe("0");

    setTtsEnabled(true);
    expect(getSfxEnabled()).toBe(false);
    expect(getTtsEnabled()).toBe(true);
    expect(storage.getItem(TTS_STORAGE_KEY)).toBe("1");
  });
});
