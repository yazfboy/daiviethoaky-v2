/**
 * Dòng thông báo bắt buộc: nhân vật do AI nhập vai.
 * tone="then" khi đặt trên nền sơn then. short: bản gọn cho thanh trên màn chat.
 */
export function AiNotice({
  className = "",
  tone = "paper",
  short = false,
}: {
  className?: string;
  tone?: "paper" | "then";
  short?: boolean;
}) {
  const color = tone === "then" ? "text-cream-muted" : "text-ink-soft";
  return (
    <p role="note" className={`text-[13px] leading-snug ${color} ${className}`}>
      {short
        ? "Lời nhân vật do AI viết, có thể sai với sử sách. Nên tra lại sử liệu."
        : "Lời nhân vật do AI viết khi nhập vai, có thể sai với sử sách. Gặp chi tiết quan trọng, bạn nên tra lại sử liệu."}
    </p>
  );
}
