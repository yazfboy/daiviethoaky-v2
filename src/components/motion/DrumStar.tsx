import { DRUM_STAR_PATH } from "@/lib/ui/drumStar";

/** Ngôi sao tâm trống, tô bằng currentColor. */
export function DrumStar({ className }: { className?: string }) {
  return (
    <svg viewBox="-70 -70 140 140" className={className} aria-hidden focusable="false">
      <path d={DRUM_STAR_PATH} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** Sao nhỏ xoay, kèm hai vòng vân lan ra: dấu hiệu "đang chờ" riêng của app. */
export function PulseStar({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`pulse-star ${className}`} style={{ width: size, height: size }} aria-hidden>
      <DrumStar />
    </span>
  );
}
