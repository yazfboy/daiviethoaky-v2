"use client";

import { m } from "motion/react";

/** Công tắc "Minh họa bằng video" ở màn chat (mặc định tắt). Núm trượt bằng lò xo, vùng bấm cao 44px. */
export function VideoToggle({ on, onChange, className = "" }: { on: boolean; onChange: (on: boolean) => void; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Minh họa bằng video"
      onClick={() => onChange(!on)}
      className={`group inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded px-1 text-[13px] text-ink-soft hover:text-cinnabar ${className}`}
    >
      <span
        aria-hidden
        className={`relative inline-block h-5 w-9 rounded-full border transition-colors duration-300 ${
          on ? "border-cinnabar bg-cinnabar" : "border-ink-faint/60 bg-paper-deep"
        }`}
      >
        <m.span
          className="absolute top-[2px] left-[2px] h-3.5 w-3.5 rounded-full bg-scroll shadow-sm"
          initial={false}
          animate={{ x: on ? 16 : 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 30 }}
        />
      </span>
      <span className="sm:hidden">Video</span>
      <span className="hidden sm:inline">Minh họa bằng video</span>
    </button>
  );
}
