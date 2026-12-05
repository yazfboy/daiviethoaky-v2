import type { EmblemKind } from "@/lib/ui/homeCopy";

/** Hình vẽ nét mảnh cho từng tấm bình, tô bằng currentColor. */
export function Emblem({ kind, className }: { kind: EmblemKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {SHAPES[kind]}
    </svg>
  );
}

const PETALS =
  "c-2-5 2-8 0-9 2 1 5 4 0 9m2.6 2c4-3 8 0 9-2 0 3-3 6-9 2m-1 3c3 4 0 8 2 9-3 0-6-3-2-9m-3.6 0c-4 3-7 2-9 4 1-3 3-6 9-4m0-3c-5-1-6-4-8-5 3 0 6 0 8 5";

function Blossom({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="2.6" />
      <path d={`M${x} ${y - 3}${PETALS}`} />
    </>
  );
}

const SHAPES: Record<EmblemKind, React.ReactNode> = {
  // Bãi cọc Bạch Đằng nhô lên khi nước triều rút.
  coc: (
    <>
      <path d="M22 86 26 34 29 28 31 34 28 86M40 86 43 22 46 16 48 22 46 86M58 86 59 30 62 24 64 30 64 86M75 86 73 40 76 35 79 41 81 86" />
      <path d="M8 70q7-5 14 0t14 0 14 0 14 0 14 0 14 0M4 80q7-5 14 0t14 0 14 0 14 0 14 0 14 0 14 0M8 90q7-5 14 0t14 0 14 0 14 0 14 0 14 0" />
    </>
  ),
  // Cuộn hịch mở, chữ viết theo cột dọc.
  hich: (
    <>
      <path d="M20 16c-3 0-3 8 0 8h60c3 0 3-8 0-8ZM20 76c-3 0-3 8 0 8h60c3 0 3-8 0-8Z" />
      <path d="M28 24v52M72 24v52" />
      <path d="M64 30v4m0 4v6m0 4v3m0 4v8M55 30v7m0 4v3m0 5v9m0 4v3M46 30v3m0 4v8m0 4v5m0 4v4M37 30v5m0 5v4m0 5v6" />
    </>
  ),
  // Cành thông Côn Sơn.
  thong: (
    <>
      <path d="M8 74c18-6 30-16 44-30s26-22 40-26M36 56c-2-8 0-16 4-22M60 36c4 4 10 6 18 6" />
      <path d="M40 34l-6-10m6 10 0-12m0 12 6-10m-6 10 9-6m-9 6-10-5" />
      <path d="M78 42l4-10m-4 10 9-6m-9 6 11 0m-11 0 8 7m-8-7 2 11" />
      <path d="M92 18l-4-10m4 10 4-10m-4 10 8-4m-8 4 6 6m-6-6-10 1" />
      <path d="M22 66l-8-6m8 6-4-9m4 9 3-10m-3 10 8-6M50 46l-2-10m2 10 5-9m-5 9 9-4" />
    </>
  ),
  // Cành đào Tết.
  dao: (
    <>
      <path d="M10 88c14-14 22-30 30-46s20-26 34-30M40 42c8 2 16 0 24-6M30 62c-6-4-10-10-12-18" />
      <Blossom x={64} y={36} />
      <Blossom x={74} y={12} />
      <Blossom x={18} y={44} />
      <path d="M48 28c2-3 5-3 6 0-1 3-4 3-6 0ZM36 54c2-3 5-3 6 0-1 3-4 3-6 0ZM26 72c2-3 5-3 6 0-1 3-4 3-6 0Z" />
    </>
  ),
};
