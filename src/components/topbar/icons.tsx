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

/** Chữ G nhiều màu của Google, theo hướng dẫn nút "Đăng nhập bằng Google". */
export function GoogleMark({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Hình người tròn khi tài khoản không có ảnh đại diện (hoặc ảnh chưa tải). */
export function AvatarFallback({ name, className = "" }: { name?: string; className?: string }) {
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
