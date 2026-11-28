import { useSyncExternalStore } from "react";

// Công tắc "Minh họa bằng video": mặc định tắt, lưu trong localStorage, dùng chung cho mọi nhân vật
// (đổi nhân vật hay tải lại trang vẫn giữ). Trình duyệt chặn lưu trữ thì vẫn bật/tắt được trong phiên.

const KEY = "dvhk:video:v1";
const listeners = new Set<() => void>();
let memory = false;

function read(): boolean {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === null ? memory : v === "1";
  } catch {
    return memory;
  }
}

export function setVideoSetting(on: boolean): void {
  memory = on;
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // trình duyệt chặn lưu trữ: chỉ giữ trong phiên
  }
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** [đang bật?, đặt lại]. Lúc dựng trang ở server luôn là tắt. */
export function useVideoSetting(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  return [on, setVideoSetting];
}
