// Nét vẽ tay cho thanh trên cùng (Phase 12): SVG, không dùng emoji hay ký tự làm icon.

export function MenuMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <path d="M4 7.2c5.2-.6 10.6-.5 16 0M4 12c5.4.4 10.8.3 16-.2M4 16.8c5-.5 10.4-.4 16 .1" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function CloseMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <path d="M6 6.4c4 3.6 8 7.4 12 11.4M18 6c-4.2 3.9-8.1 7.9-11.8 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function CaretMark({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden focusable="false">
      <path d="M3.5 6.2 8 10.4l4.5-4.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Hình tròn mang chữ cái đầu của tên tài khoản. */
export function Avatar({ name, className = "" }: { name?: string; className?: string }) {
  const initial = (name?.trim()[0] ?? "").toUpperCase();
  return (
    <span aria-hidden className={`inline-grid place-items-center rounded-full bg-cinnabar font-display text-[15px] text-seal-ink ${className}`}>
      {initial || (
        <svg viewBox="0 0 20 20" className="h-4 w-4">
          <circle cx="10" cy="7.4" r="3.2" fill="currentColor" />
          <path d="M3.8 17c.8-3.3 3.3-5 6.2-5s5.4 1.7 6.2 5" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
