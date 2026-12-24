import { useSyncExternalStore } from "react";
import { TEXT_SIZE_KEY, TEXT_SIZES, type TextSize } from "@/lib/textSize";

const listeners = new Set<() => void>();
const valid = (v: unknown): TextSize => TEXT_SIZES.find((s) => s.id === v)?.id ?? "vua";

function apply(size: TextSize): void {
  if (size === "vua") delete document.documentElement.dataset.coChu;
  else document.documentElement.dataset.coChu = size;
  for (const fn of listeners) fn();
}

export function setTextSize(size: TextSize): void {
  try {
    window.localStorage.setItem(TEXT_SIZE_KEY, size);
  } catch {
    // trình duyệt chặn lưu trữ: chỉ áp cho lần xem này
  }
  apply(size);
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === TEXT_SIZE_KEY) apply(valid(e.newValue));
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(
    subscribe,
    () => valid(document.documentElement.dataset.coChu),
    () => "vua",
  );
}
