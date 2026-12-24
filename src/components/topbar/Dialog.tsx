"use client";

import { useEffect, useId, useRef } from "react";
import { inertOthers } from "@/lib/client/consent";

/**
 * Hộp thoại tờ thiếp dùng chung cho thanh trên cùng (Phase 12): Góp ý, Cài đặt, đăng xuất, xác nhận xóa.
 * Cùng kiểu với tờ thiếp thông báo dữ liệu (Phase 7): phủ màu mực đặc, khóa phần còn lại của trang, Tab chỉ đi trong
 * hộp, Esc đóng (trừ khi đang bận).
 */
export function Dialog({
  title,
  onClose,
  busy = false,
  children,
  initialFocus = "first",
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: React.ReactNode;
  initialFocus?: "first" | "none";
}) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const before = document.activeElement as HTMLElement | null;
    const undo = inertOthers(sheet.parentElement ?? sheet);
    const focusables = () =>
      Array.from(sheet.querySelectorAll<HTMLElement>("button, a[href], input, textarea, select, [tabindex]:not([tabindex='-1'])")).filter(
        (el) => !el.hasAttribute("disabled"),
      );
    if (initialFocus === "first") focusables()[0]?.focus();
    else sheet.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!busyRef.current) closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      undo();
      if (before?.isConnected) before.focus();
    };
  }, [initialFocus]);

  return (
    <div
      className="consent-veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busyRef.current) closeRef.current();
      }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="consent-sheet frame-double relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-lg bg-scroll px-5 py-6 text-ink focus-visible:outline-none sm:px-8 sm:py-7"
      >
        <h2 id={titleId} className="font-display pr-10 text-2xl leading-tight text-cinnabar-deep sm:text-[1.7rem]">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

/** Kiểu nút trong hộp thoại. */
export const BTN_PRIMARY =
  "min-h-11 rounded-md bg-cinnabar px-4 text-sm font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.97] disabled:opacity-60";
export const BTN_QUIET = "min-h-11 rounded-md px-4 text-sm text-ink-soft transition hover:bg-paper-deep active:scale-[0.97] disabled:opacity-60";
