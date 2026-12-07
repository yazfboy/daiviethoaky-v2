import type { LegendGlyph } from "@/lib/saBan/legend";
import type { SideTone, UnitKind } from "@/lib/saBan/types";

// Ký hiệu sa bàn (Phase 8), tự vẽ bằng path SVG theo bộ ký hiệu đã duyệt (docs/sa-ban/README.md).
// Gốc tọa độ (0, 0) của mỗi ký hiệu là vị trí đạo quân: chân cột cờ (bộ, kỵ), giữa thân thuyền (thủy), chân voi
// (tượng), tâm ấn (chủ tướng). Đơn vị là px màn hình ở cỡ khung minh họa.

export const INK = "#23180f";
export const INK_SOFT = "#57412c";
export const BANK = "#6b563d";
/** Nền giấy của bản đồ; cũng là màu viền chữ. */
export const PAPER = "#efe4cc";
/** Lề giấy ngoài mép bản đồ (chữ INK_SOFT trên nền này 6,6:1). */
export const MARGIN = "#e3d5b6";
export const WATER = "#c9d3cc";
export const WATER_EDGE = "#5e7a70";
/** Bãi triều thời ấy: nhạt hơn mặt nước. */
export const TIDAL = "#d7ddd2";
/** Chữ tên sông, biển (7,5:1 trên giấy, 6,2:1 trên nước). */
export const WATER_TEXT = "#2f4b44";
export const SEAL_INK = "#f6e9d4";

export const TONE_FILL: Record<SideTone, string> = { son: "#9b2c1f", cham: "#2c3e5c", giay: PAPER };
export const TONE_LINE: Record<SideTone, string> = { son: "#9b2c1f", cham: "#2c3e5c", giay: "#2c3e5c" };

/** Vòng nét đứt dưới chân ký hiệu: vị trí ước đoán. */
export const FOOTPRINT: Record<UnitKind, { cy: number; rx: number; ry: number }> = {
  thuy: { cy: 3, rx: 14.5, ry: 4.5 },
  bo: { cy: 0.5, rx: 9, ry: 3 },
  ky: { cy: 0.5, rx: 9, ry: 3 },
  tuong: { cy: 0.5, rx: 13, ry: 3.5 },
  "chu-tuong": { cy: 12, rx: 12, ry: 3.5 },
};

/** Gạch chéo đạo quân tan vỡ. */
export const SLASH: Record<UnitKind, string> = {
  thuy: "M-12 5L11 -16",
  bo: "M-4 3L15 -19",
  ky: "M-4 3L15 -19",
  tuong: "M-11 2L14 -16",
  "chu-tuong": "M-11 11L11 -11",
};

/** Nền giấy ôm sát ký hiệu, để ký hiệu đọc được khi nằm trên bãi cọc hay mũi tên. Vẽ dưới UnitShape. */
export function UnitHalo({ kind }: { kind: UnitKind }) {
  const g = { fill: PAPER, stroke: PAPER, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const, opacity: 0.88 };
  switch (kind) {
    case "thuy":
      return (
        <g {...g}>
          <path d="M0 -1V-15" />
          <path d="M0.75 -14.5l7.5 4.5-7.5 3.2z" />
          <path d="M-12 -4q12 7.5 24 0l-3 5.25q-9 4.5-18 0z" />
        </g>
      );
    case "bo":
      return (
        <g {...g}>
          <path d="M0 0V-18" />
          <rect x={0.75} y={-18} width={14} height={8.5} />
        </g>
      );
    case "ky":
      return (
        <g {...g}>
          <path d="M0 0V-18" />
          <path d="M0.75 -18h14l-4.5 4.25 4.5 4.25h-14z" />
        </g>
      );
    case "tuong":
      return (
        <g {...g}>
          <path d="M-10 0v-7c0-4.5 3.5-7 8.5-7h6c4.2 0 6.5 3 6.5 6.8 0 3 1.3 5.4 2.5 7.4h-2.3c-1.3-1.5-2.2-3.4-2.7-5.2v5.2h-3.2v-4h-9.3v4h-3.2z" />
        </g>
      );
    case "chu-tuong":
      return (
        <g {...g}>
          <rect x={-9} y={-9} width={18} height={18} rx={1.5} />
        </g>
      );
  }
}

/**
 * Hình một đạo quân. faint: tô nhạt (đang chờ, mai phục). Màu giấy (bên thứ ba) luôn có viền chàm.
 */
export function UnitShape({ kind, tone, faint = false }: { kind: UnitKind; tone: SideTone; faint?: boolean }) {
  const fill = TONE_FILL[tone];
  const line = TONE_LINE[tone];
  const fo = faint ? 0.3 : 1;
  const outlined = faint || tone === "giay";
  const shape = {
    fill,
    fillOpacity: fo,
    stroke: outlined ? line : "none",
    strokeWidth: 1,
    strokeLinejoin: "round" as const,
  };
  const pole = (y0: number, y1: number) => (
    <line x1={0} y1={y0} x2={0} y2={y1} stroke={line} strokeWidth={1.5} strokeOpacity={faint ? 0.55 : 1} />
  );
  switch (kind) {
    case "thuy":
      return (
        <>
          {pole(-1, -15)}
          <path d="M0.75 -14.5l7.5 4.5-7.5 3.2z" {...shape} />
          <path d="M-12 -4q12 7.5 24 0l-3 5.25q-9 4.5-18 0z" {...shape} />
        </>
      );
    case "bo":
      return (
        <>
          {pole(0, -18)}
          <rect x={0.75} y={-18} width={14} height={8.5} {...shape} />
        </>
      );
    case "ky":
      return (
        <>
          {pole(0, -18)}
          <path d="M0.75 -18h14l-4.5 4.25 4.5 4.25h-14z" {...shape} />
        </>
      );
    case "tuong":
      return (
        <>
          <path
            d="M-10 0v-7c0-4.5 3.5-7 8.5-7h6c4.2 0 6.5 3 6.5 6.8 0 3 1.3 5.4 2.5 7.4h-2.3c-1.3-1.5-2.2-3.4-2.7-5.2v5.2h-3.2v-4h-9.3v4h-3.2z"
            {...shape}
          />
          <path d="M2.4 -11.2q-2.6 2.4 0 5.4" fill="none" stroke={tone === "giay" ? line : SEAL_INK} strokeWidth={1} strokeOpacity={faint ? 0.6 : 1} />
        </>
      );
    case "chu-tuong":
      return (
        <>
          <rect x={-9} y={-9} width={18} height={18} rx={1.5} {...shape} />
          <rect
            x={-6.25}
            y={-6.25}
            width={12.5}
            height={12.5}
            rx={0.8}
            fill="none"
            stroke={tone === "giay" ? line : SEAL_INK}
            strokeWidth={1}
            strokeOpacity={faint ? 0.6 : 1}
          />
        </>
      );
  }
}

export function Footprint({ kind, tone }: { kind: UnitKind; tone: SideTone }) {
  const f = FOOTPRINT[kind];
  return (
    <ellipse
      cx={0}
      cy={f.cy}
      rx={f.rx}
      ry={f.ry}
      fill="none"
      stroke={TONE_LINE[tone]}
      strokeWidth={1.1}
      strokeDasharray="3 2.4"
      strokeOpacity={0.9}
    />
  );
}

/** Gạch chéo có viền giấy để nổi trên cả nền son lẫn nền chàm. */
export function Slash({ kind }: { kind: UnitKind }) {
  return (
    <>
      <path d={SLASH[kind]} stroke={PAPER} strokeWidth={3.6} strokeLinecap="round" fill="none" />
      <path d={SLASH[kind]} stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </>
  );
}

/** Ký hiệu trong chú giải: hộp 34×24 px. Hình quân vẽ màu mực (màu chỉ dùng để phân bên). */
export function LegendGlyphSvg({ glyph }: { glyph: LegendGlyph }) {
  return (
    <svg viewBox="0 0 34 24" width={34} height={24} aria-hidden focusable="false" className="shrink-0">
      <LegendGlyphBody glyph={glyph} />
    </svg>
  );
}

function LegendGlyphBody({ glyph }: { glyph: LegendGlyph }) {
  const neutral = "#57412c";
  switch (glyph.t) {
    case "side":
      return <rect x={7} y={5} width={20} height={14} rx={2} fill={TONE_FILL[glyph.tone]} stroke={TONE_LINE[glyph.tone]} strokeWidth={glyph.tone === "giay" ? 1.2 : 0} />;
    case "unit": {
      const y = glyph.kind === "chu-tuong" ? 12 : glyph.kind === "thuy" ? 16 : 20;
      const x = glyph.kind === "bo" || glyph.kind === "ky" ? 11 : 17;
      return (
        <g transform={`translate(${x} ${y})`} style={{ color: neutral }}>
          <NeutralUnit kind={glyph.kind} />
        </g>
      );
    }
    case "state":
      return (
        <g transform="translate(17 16)">
          <UnitShape kind="thuy" tone="son" faint={glyph.state === "an"} />
          {glyph.state === "tan" && <Slash kind="thuy" />}
        </g>
      );
    case "approx-unit":
      return (
        <g transform="translate(17 16)">
          <Footprint kind="thuy" tone="son" />
          <UnitShape kind="thuy" tone="son" />
        </g>
      );
    case "move": {
      const d = "M3 13.4L22 12.6V8.5L31 12 22 15.5V11.4L3 10.6Z";
      if (!glyph.approx) {
        return glyph.kind === "tien" ? (
          <path d={d} fill={neutral} />
        ) : (
          <path d={d} fill={neutral} fillOpacity={0.16} stroke={neutral} strokeWidth={1.3} strokeLinejoin="round" />
        );
      }
      return glyph.kind === "tien" ? (
        <>
          <line x1={3} y1={12} x2={21} y2={12} stroke={neutral} strokeWidth={4} strokeDasharray="5 3" />
          <path d="M21 7.5L31 12 21 16.5Z" fill={neutral} />
        </>
      ) : (
        <path d={d} fill={neutral} fillOpacity={0.16} stroke={neutral} strokeWidth={1.3} strokeDasharray="3.2 2.2" strokeLinejoin="round" />
      );
    }
    case "mark":
      if (glyph.kind === "coc") {
        return (
          <g opacity={glyph.sunk ? 0.3 : 1}>
            {glyph.approx && <rect x={4} y={3.5} width={26} height={17} rx={3} fill="none" stroke={INK_SOFT} strokeWidth={0.9} strokeDasharray="3 2.2" />}
            <path d="M8 16l2-7M13 16l2-7M18 16l2-7M23 16l2-7M10.5 19l1.4-5M15.5 19l1.4-5M20.5 19l1.4-5" stroke={INK_SOFT} strokeWidth={1.2} strokeLinecap="round" />
          </g>
        );
      }
      if (glyph.kind === "cau") {
        return (
          <g fill="none" stroke={INK_SOFT} strokeLinecap="round">
            <path d={glyph.broken ? "M3 12H13M21 12H31" : "M3 12H31"} strokeWidth={1.8} />
            <path d={glyph.broken ? "M4 7.5v9M8 7.5v9M12 7.5v9M22 7.5v9M26 7.5v9M30 7.5v9" : "M5 7.5v9M11 7.5v9M17 7.5v9M23 7.5v9M29 7.5v9"} strokeWidth={1.3} />
          </g>
        );
      }
      return (
        <path
          d="M5 20V9h3V6h3v3h3V6h3v3h3V6h3v3h3V6h3v3h-0V20Z"
          fill="none"
          stroke={INK}
          strokeWidth={1.3}
          strokeDasharray={glyph.approx ? "3 2" : undefined}
          strokeLinejoin="round"
        />
      );
    case "old":
      return (
        <rect
          x={3}
          y={4}
          width={28}
          height={16}
          rx={2}
          fill={glyph.kind === "mat-nuoc" ? WATER : TIDAL}
          stroke={WATER_EDGE}
          strokeWidth={1.1}
          strokeDasharray="4 2.6"
        />
      );
    case "water":
      return (
        <>
          <rect x={3} y={4} width={28} height={16} rx={2} fill={WATER} />
          <path d="M3 9.5q7-3.5 14 0t14 0" fill="none" stroke={BANK} strokeWidth={0.9} />
        </>
      );
  }
}

/** Hình quân màu mực cho chú giải (không gắn với bên nào). */
function NeutralUnit({ kind }: { kind: UnitKind }) {
  const c = "#57412c";
  switch (kind) {
    case "thuy":
      return (
        <>
          <line x1={0} y1={-1} x2={0} y2={-15} stroke={c} strokeWidth={1.5} />
          <path d="M0.75 -14.5l7.5 4.5-7.5 3.2z" fill={c} />
          <path d="M-12 -4q12 7.5 24 0l-3 5.25q-9 4.5-18 0z" fill={c} />
        </>
      );
    case "bo":
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={-18} stroke={c} strokeWidth={1.5} />
          <rect x={0.75} y={-18} width={14} height={8.5} fill={c} />
        </>
      );
    case "ky":
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={-18} stroke={c} strokeWidth={1.5} />
          <path d="M0.75 -18h14l-4.5 4.25 4.5 4.25h-14z" fill={c} />
        </>
      );
    case "tuong":
      return (
        <>
          <path
            d="M-10 0v-7c0-4.5 3.5-7 8.5-7h6c4.2 0 6.5 3 6.5 6.8 0 3 1.3 5.4 2.5 7.4h-2.3c-1.3-1.5-2.2-3.4-2.7-5.2v5.2h-3.2v-4h-9.3v4h-3.2z"
            fill={c}
          />
          <path d="M2.4 -11.2q-2.6 2.4 0 5.4" fill="none" stroke={SEAL_INK} strokeWidth={1} />
        </>
      );
    case "chu-tuong":
      return (
        <>
          <rect x={-9} y={-9} width={18} height={18} rx={1.5} fill={c} />
          <rect x={-6.25} y={-6.25} width={12.5} height={12.5} rx={0.8} fill="none" stroke={SEAL_INK} strokeWidth={1} />
        </>
      );
  }
}
