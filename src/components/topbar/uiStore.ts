import { useSyncExternalStore } from "react";
import type { CharacterId } from "@/lib/characters";

// Tấm nào của thanh trên cùng đang mở (Phase 12): mục lục điện thoại, Góp ý, Cài đặt, đăng xuất, xóa dữ liệu trên máy.
// Dùng chung giữa thanh trên cùng và đầu màn chat trên điện thoại (phương án A: nút mục lục nằm ở đầu màn chat).

export type TopPanel = "menu" | "feedback" | "settings" | "logout" | "forget-device" | null;

/** Lời đáp đang bị "Báo sai sử"; null: góp ý chung. */
export interface ReportTarget {
  characterId: CharacterId;
  question: string | null;
  reply: string;
}
let report: ReportTarget | null = null;
export const reportTarget = (): ReportTarget | null => report;

let panel: TopPanel = null;
/** Phần tử có focus trước khi mở tấm, để trả focus về khi đóng. */
let opener: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function openPanel(p: Exclude<TopPanel, null>): void {
  if (typeof document !== "undefined" && panel === null) opener = document.activeElement as HTMLElement | null;
  panel = p;
  for (const fn of listeners) fn();
}

/** Mở hộp Góp ý; có `target` thì là "Báo sai sử" cho lời đáp đó. */
export function openFeedback(target: ReportTarget | null = null): void {
  report = target;
  openPanel("feedback");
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
