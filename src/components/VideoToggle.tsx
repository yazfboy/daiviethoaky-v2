"use client";

/** Công tắc "Minh họa bằng video" ở màn chat (mặc định tắt). */
export function VideoToggle({ on, onChange, className = "" }: { on: boolean; onChange: (on: boolean) => void; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`inline-flex shrink-0 items-center gap-2 rounded px-1 py-0.5 text-xs text-ink-soft hover:text-cinnabar sm:text-[13px] ${className}`}
    >
      <span
        aria-hidden
        className={`relative inline-block h-[18px] w-8 rounded-full border transition-colors ${
          on ? "border-cinnabar bg-cinnabar" : "border-line bg-paper-deep"
        }`}
      >
        <span
          className={`absolute top-1/2 left-0.5 h-3 w-3 -translate-y-1/2 rounded-full bg-scroll shadow-sm transition-transform ${
            on ? "translate-x-[14px]" : ""
          }`}
        />
      </span>
      Minh họa bằng video
    </button>
  );
}
