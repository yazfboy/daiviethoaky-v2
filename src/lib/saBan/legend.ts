import type { BattleData, Mark, Move, OldGeo, SideTone, Unit, UnitKind } from "@/lib/saBan/types";

// Chú giải của một trận (Phase 8): chỉ liệt kê ký hiệu có mặt trong trận đang xem.

export type LegendGlyph =
  | { t: "side"; tone: SideTone }
  | { t: "unit"; kind: UnitKind }
  | { t: "state"; state: "an" | "tan" }
  | { t: "approx-unit" }
  | { t: "move"; kind: Move["kind"]; approx: boolean }
  | { t: "mark"; kind: Mark["kind"]; approx: boolean; sunk?: boolean; broken?: boolean }
  | { t: "old"; kind: OldGeo["kind"] }
  | { t: "water" };

export interface LegendEntry {
  key: string;
  label: string;
  glyph: LegendGlyph;
}

const UNIT_LABEL: Record<UnitKind, string> = {
  thuy: "Thủy quân",
  bo: "Bộ binh",
  ky: "Kỵ binh",
  tuong: "Tượng binh",
  "chu-tuong": "Chủ tướng, kèm tên",
};

const MARK_LABEL: Record<Mark["kind"], string> = {
  coc: "Bãi cọc",
  thanh: "Thành, lũy",
  don: "Đồn",
  cau: "Cầu phao",
};

const OLD_LABEL: Record<OldGeo["kind"], string> = {
  "bai-trieu": "Bãi triều thời ấy, gần đúng",
  "mat-nuoc": "Mặt nước thời ấy, gần đúng",
  "dam-lay": "Đầm lầy thời ấy, gần đúng",
};

export interface Legend {
  /** Màu từng bên. */
  sides: LegendEntry[];
  /** Ký hiệu quân, mũi tên, dấu trên bản đồ. */
  symbols: LegendEntry[];
  /** Có chỗ vẽ nét đứt (vị trí, hướng đi gần đúng). */
  hasApprox: boolean;
}

export function legendOf(b: BattleData): Legend {
  const units: Unit[] = b.stages.flatMap((s) => s.units);
  const moves: Move[] = b.stages.flatMap((s) => s.moves);
  const marks: Mark[] = b.stages.flatMap((s) => s.marks);
  const usedSides = new Set([...units.map((u) => u.side), ...moves.map((m) => m.side)]);

  const sides: LegendEntry[] = b.sides
    .filter((s) => usedSides.has(s.id))
    .map((s) => ({ key: `side-${s.id}`, label: s.name, glyph: { t: "side", tone: s.tone } }));

  const symbols: LegendEntry[] = [];
  const kinds: UnitKind[] = ["thuy", "bo", "ky", "tuong", "chu-tuong"];
  for (const kind of kinds) {
    if (units.some((u) => u.kind === kind)) symbols.push({ key: `unit-${kind}`, label: UNIT_LABEL[kind], glyph: { t: "unit", kind } });
  }
  if (units.some((u) => u.state === "an")) {
    symbols.push({ key: "state-an", label: "Đang chờ, mai phục (tô nhạt)", glyph: { t: "state", state: "an" } });
  }
  if (units.some((u) => u.state === "tan")) {
    symbols.push({ key: "state-tan", label: "Tan vỡ (gạch chéo)", glyph: { t: "state", state: "tan" } });
  }
  if (units.some((u) => u.approx)) {
    symbols.push({ key: "approx-unit", label: "Vị trí ước đoán (vòng nét đứt)", glyph: { t: "approx-unit" } });
  }
  for (const kind of ["tien", "rut"] as const) {
    const word = kind === "tien" ? "Tiến đánh" : "Rút chạy";
    if (moves.some((m) => m.kind === kind && !m.approx)) {
      symbols.push({ key: `move-${kind}`, label: word, glyph: { t: "move", kind, approx: false } });
    }
    if (moves.some((m) => m.kind === kind && m.approx)) {
      symbols.push({ key: `move-${kind}-approx`, label: `${word}, hướng gần đúng`, glyph: { t: "move", kind, approx: true } });
    }
  }
  for (const kind of ["coc", "thanh", "don", "cau"] as const) {
    const ofKind = marks.filter((m) => m.kind === kind);
    if (ofKind.length === 0) continue;
    const approx = ofKind.some((m) => m.approx);
    symbols.push({
      key: `mark-${kind}`,
      label: approx ? `${MARK_LABEL[kind]}, vị trí gần đúng` : MARK_LABEL[kind],
      glyph: { t: "mark", kind, approx, broken: ofKind.some((m) => m.state === "gay") },
    });
    if (ofKind.some((m) => m.state === "chim")) {
      symbols.push({
        key: `mark-${kind}-chim`,
        label: `${MARK_LABEL[kind]} chìm lúc triều lên (nét nhạt)`,
        glyph: { t: "mark", kind, approx, sunk: true },
      });
    }
  }
  for (const kind of ["bai-trieu", "mat-nuoc", "dam-lay"] as const) {
    if (b.oldGeo.some((g) => g.kind === kind)) symbols.push({ key: `old-${kind}`, label: OLD_LABEL[kind], glyph: { t: "old", kind } });
  }
  symbols.push({ key: "water", label: "Sông, biển ngày nay (bờ nét mảnh)", glyph: { t: "water" } });

  const hasApprox =
    units.some((u) => u.approx) || moves.some((m) => m.approx) || marks.some((m) => m.approx) || b.oldGeo.length > 0;
  return { sides, symbols, hasApprox };
}
