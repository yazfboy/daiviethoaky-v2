import { useSyncExternalStore } from "react";

// Tấm nào của thanh trên cùng đang mở (Phase 12): mục lục điện thoại, Góp ý, Cài đặt, hộp xác nhận xóa tài khoản.
// Dùng chung giữa thanh trên cùng và đầu màn chat trên điện thoại (phương án A: nút mục lục nằm ở đầu màn chat).

export type TopPanel = "menu" | "feedback" | "settings" | "delete-account" | null;

let panel: TopPanel = null;
/** Phần tử có focus trước khi mở tấm, để trả focus về khi đóng. */
let opener: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function openPanel(p: Exclude<TopPanel, null>): void {
  if (typeof document !== "undefined" && panel === null) opener = document.activeElement as HTMLElement | null;
  panel = p;
  for (const fn of listeners) fn();
}

export function closePanel(): void {
  if (panel === null) return;
  panel = null;
  for (const fn of listeners) fn();
  const back = opener;
  opener = null;
  if (back?.isConnected) requestAnimationFrame(() => back.focus());
}

export function useTopPanel(): TopPanel {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => panel,
    () => null,
  );
}
