"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Menu thả xuống dùng bàn phím được (Phase 12): Enter / Space / mũi tên xuống mở và đưa focus vào mục đầu; mũi tên
 * lên/xuống, Home, End đi giữa các mục; Esc đóng và trả focus về nút; Tab hay bấm ra ngoài thì đóng.
 */
export function useMenu<B extends HTMLElement = HTMLButtonElement>() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<B>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  const openAndFocus = (which: "first" | "last") => {
    setOpen(true);
    requestAnimationFrame(() => {
      const list = items();
      (which === "first" ? list[0] : list[list.length - 1])?.focus();
    });
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const buttonProps = {
    ref: buttonRef,
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    onClick: () => (open ? setOpen(false) : openAndFocus("first")),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openAndFocus("first");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        openAndFocus("last");
      }
    },
  };

  const menuProps = {
    ref: menuRef,
    role: "menu" as const,
    onKeyDown: (e: React.KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      let next = -1;
      if (e.key === "ArrowDown") next = (i + 1) % list.length;
      else if (e.key === "ArrowUp") next = (i - 1 + list.length) % list.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = list.length - 1;
      else if (e.key === "Tab") {
        setOpen(false);
        return;
      }
      if (next >= 0) {
        e.preventDefault();
        list[next]?.focus();
      }
    },
  };

  return { open, close, buttonProps, menuProps };
}
