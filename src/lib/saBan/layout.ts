import {
  arrowShape,
  centroid,
  fitCamera,
  overlapsAny,
  placeLabels,
  project,
  scaleBar,
  splitLabel,
  toScreen,
  WORD_GAP,
  type ArrowShape,
  type ArrowStyle,
  type Avoid,
  type Camera,
  type LabelInput,
  type Pad,
  type Pt,
  type Rect,
} from "@/lib/saBan/geometry";
import type { BaseMap, BattleData, Box, LonLat, Mark, Place, StageData, UnitKind, ViewRange } from "@/lib/saBan/types";

// Bố cục một giai đoạn trong khung w×h px (Phase 8): cỡ chữ và lề theo khung, khung nhìn, mũi tên, chỗ đặt chữ của quân,
// của thành đồn bãi cọc, của sông núi. Hàm thuần, bề rộng chữ đo bằng hàm truyền vào, nên test được ở mọi cỡ khung.

export interface SizeSet {
  arrow: ArrowStyle;
  pad: Pad;
  glyph: number;
  unitFont: number;
  chiefFont: number;
  placeFont: number;
}

const SIZES: Record<"panel" | "big", SizeSet> = {
  panel: {
    arrow: { tail: 2, shaft: 5.5, headLen: 15, headW: 15 },
    pad: { t: 30, r: 22, b: 30, l: 22 },
    glyph: 1,
    unitFont: 12,
    chiefFont: 13,
    placeFont: 12,
  },
  big: {
    arrow: { tail: 2.5, shaft: 7, headLen: 19, headW: 19 },
    pad: { t: 44, r: 48, b: 44, l: 48 },
    glyph: 1.35,
    unitFont: 14,
    chiefFont: 15.5,
    placeFont: 13.5,
  },
};
/** Khung thấp (điện thoại): lề hẹp hơn để vùng cần xem to hơn. */
const PAD_SHORT: Pad = { t: 26, r: 14, b: 24, l: 14 };

/** Hộp ký hiệu quân (tương đối với vị trí), để đặt chữ không đè. Đơn vị px ở cỡ khung minh họa. */
export const GLYPH_BOX: Record<UnitKind, Rect> = {
  thuy: { x: -13, y: -16, w: 26, h: 21 },
  bo: { x: -3, y: -19, w: 19, h: 21 },
  ky: { x: -3, y: -19, w: 19, h: 21 },
  tuong: { x: -11, y: -15, w: 26, h: 17 },
  "chu-tuong": { x: -10, y: -10, w: 20, h: 20 },
};
/** Hộp ký hiệu thành, đồn (một điểm). */
const FORT_BOX: Rect = { x: -12, y: -7, w: 24, h: 15 };
/** Mũi tên có quân đi theo dừng trước tâm ký hiệu ngần này px, để mũi không bị ký hiệu che. */
const TRIM: Record<UnitKind, number> = { thuy: 15, bo: 12, ky: 12, tuong: 14, "chu-tuong": 13 };

const scaled = (r: Rect, k: number): Rect => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k });

export interface Frame {
  w: number;
  h: number;
  /** Đang ở chế độ xem lớn. */
  big: boolean;
  /** Góc trên phải có nút thu gọn của khung chứa (điện thoại): chữ tránh nút, dấu Bắc xuống góc dưới. */
  button: boolean;
  size: SizeSet;
  pad: Pad;
}

/** Xem lớn trên điện thoại: khung hẹp, dùng cỡ chữ, lề của khung minh họa để còn chỗ cho bản đồ. */
export function frameOf(w: number, h: number, big: boolean, button: boolean): Frame {
  const size = SIZES[big && w >= 640 ? "big" : "panel"];
  return { w, h, big, button, size, pad: h < 260 ? PAD_SHORT : size.pad };
}

/** Khung nhìn của một giai đoạn. Xem lớn thì nới ra một chút để thấy thêm xung quanh, vì ký hiệu và chữ đã to hơn. */
export function stageCamera(base: BaseMap, box: Box, f: Frame): Camera {
  const [x0, y0, x1, y1] = box;
  const grow = f.size === SIZES.big ? 0.125 : 0;
  const dx = (x1 - x0) * grow;
  const dy = (y1 - y0) * grow;
  return fitCamera(base, [x0 - dx, y0 - dy, x1 + dx, y1 + dy], f.w, f.h, f.pad);
}

/** Khung nhìn có thấy quá mép file nền không. */
export function pastEdge(base: Pick<BaseMap, "size">, camera: Camera, f: Pick<Frame, "w" | "h">): boolean {
  return f.w / camera.k > base.size[0] + 0.01 || f.h / camera.k > base.size[1] + 0.01;
}

/** Mũi tên của giai đoạn, dựng ở độ phóng k, cùng thứ tự với `st.moves`; đường quá ngắn thì null. */
export function stageArrows(base: BaseMap, st: StageData, k: number, size: SizeSet): (ArrowShape | null)[] {
  return st.moves.map((mv) => {
    const lead = mv.units?.[0] ? st.units.find((u) => u.id === mv.units?.[0]) : undefined;
    return arrowShape(
      mv.path.map((p) => project(base, p)),
      k,
      size.arrow,
      lead ? TRIM[lead.kind] * size.glyph : 0,
    );
  });
}

/** Thước tỉ lệ ở độ phóng k. */
export function frameBar(base: BaseMap, k: number, big: boolean): { km: number; px: number } {
  return scaleBar(k, base.unitM, big ? 96 : 70);
}

/** Chỗ của dấu Bắc: góc trên phải; góc ấy có nút thì xuống góc dưới phải. */
export function northAt(f: Frame): Pt {
  return [f.w - (f.big ? 22 : 18), f.button ? f.h - 32 : f.big ? 18 : 12];
}

/** Các góc có chữ hay nút cố định: dòng "Sơ đồ gần đúng", dấu Bắc, thước tỉ lệ, nút thu gọn. */
export function fixedCorners(f: Frame, barPx: number): Rect[] {
  const [nx, ny] = northAt(f);
  return [
    { x: 0, y: 0, w: 118, h: 30 },
    { x: nx - 16, y: ny - 6, w: f.w - nx + 16, h: 34 },
    { x: 0, y: f.h - 34, w: barPx + 20, h: 34 },
    ...(f.button ? [{ x: f.w - 41, y: 0, w: 41, h: 41 }] : []),
  ];
}

/** quan: tên quân; tuong: tên chủ tướng; dat: tên đất, thành, đồn; nuoc: tên sông, biển, địa lý thời ấy (nghiêng). */
export type TextStyle = "quan" | "tuong" | "dat" | "nuoc";
export type Measure = (text: string, px: number, style: TextStyle) => number;

export interface UnitLabel extends LabelInput {
  lines: string[];
  font: number;
}

export interface MapName {
  id: string;
  text: string;
  /** Tọa độ nền. */
  at: Pt;
  kind: Place["kind"] | "old";
  /** Tâm chữ so với điểm đặt, px. */
  off: Pt;
  visible: boolean;
}

export interface StageLayout {
  items: UnitLabel[];
  /** Góc trên trái hộp chữ của từng đạo quân, tương đối với ký hiệu. */
  offsets: Map<string, Pt>;
  names: MapName[];
  /** Hộp trên màn hình của các tên đang hiện (test dùng). */
  nameBoxes: Map<string, Rect>;
}

const hits = (r: Rect, pts: readonly Pt[], m: number): number =>
  pts.filter(([x, y]) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m).length;

export function layoutStage({
  battle,
  base,
  stage: st,
  frame: f,
  camera,
  arrows,
  barPx,
  measure,
}: {
  battle: BattleData;
  base: BaseMap;
  stage: StageData;
  frame: Frame;
  camera: Camera;
  arrows: readonly ArrowShape[];
  barPx: number;
  measure: Measure;
}): StageLayout {
  const { w, h, size: S } = f;
  const screen = (p: LonLat): Pt => toScreen(camera, w, h, project(base, p));
  const corners = fixedCorners(f, barPx);

  const units = [...st.units].sort((a, b) => Number(b.kind === "chu-tuong") - Number(a.kind === "chu-tuong"));
  const items: UnitLabel[] = units.map((u) => {
    const chief = u.kind === "chu-tuong";
    const px = chief ? S.chiefFont : S.unitFont;
    const lines = splitLabel(u.label, S === SIZES.big ? 22 : 18);
    return {
      id: u.id,
      at: screen(u.at),
      glyph: scaled(GLYPH_BOX[u.kind], S.glyph),
      w: Math.max(...lines.map((ln) => measure(ln, px, chief ? "tuong" : "quan"))) + 4,
      h: lines.length * px * 1.2 + 2,
      lines,
      font: px,
    };
  });

  // Chữ có viền giấy nên vắt ngang một mũi tên dài vẫn đọc được; che gần hết mũi tên ngắn, hay che đầu mũi, thì nặng hơn.
  const paths = arrows.map((a) => a.samples.map((p) => toScreen(camera, w, h, p)));
  const onArrows: Avoid[] = paths.flatMap((pts) =>
    pts.map((p, i) => ({ p, cost: 12 * Math.max(1, 14 / pts.length) * (i >= pts.length - 3 ? 1.6 : 1) })),
  );

  // Tên bãi cọc, thành, đồn. Bãi cọc đang chìm, dấu nằm ngoài khung thì không ghi tên.
  const markItems: LabelInput[] = st.marks
    .filter((mk) => {
      const [x, y] = screen(markAt(mk));
      return mk.label && mk.state !== "chim" && x > 6 && y > 6 && x < w - 6 && y < h - 6;
    })
    .map((mk) => {
      const at = screen(markAt(mk));
      return {
        id: `mark-${mk.id}`,
        at,
        glyph: markBox(mk, screen, at, S.glyph),
        w: measure(mk.label ?? "", S.placeFont, "dat") + 4,
        h: S.placeFont * 1.3,
        area: mk.area !== undefined,
        weak: true,
      };
    });
  const offsets = placeLabels([...items, ...markItems], [...onArrows, ...markItems.flatMap(areaPts)], { w, h }, corners);
  const unitBoxes: Rect[] = items.flatMap((it) => [labelBox(it, offsets), glyphBox(it)]);

  // Tên dấu nằm sẵn cho cả trận, chỉ hiện ở giai đoạn có dấu đó; đè lên quân, lên góc cố định, lên tên dấu khác hay
  // che một khúc mũi tên thì ẩn.
  const names: MapName[] = [];
  const nameBoxes = new Map<string, Rect>();
  const taken: Rect[] = [...unitBoxes, ...corners];
  const named = new Map<string, Mark>();
  for (const mk of battle.stages.flatMap((s) => s.marks)) if (mk.label && !named.has(mk.id)) named.set(mk.id, mk);
  const marked: Rect[] = [];
  for (const mk of named.values()) {
    const id = `mark-${mk.id}`;
    const it = markItems.find((x) => x.id === id);
    const rect = it ? labelBox(it, offsets) : null;
    const visible =
      rect !== null && !overlapsAny(rect, [...unitBoxes, ...corners, ...marked], 0.03) && paths.every((pts) => hits(rect, pts, 0) < 4);
    const off = it ? offsets.get(id) : undefined;
    const center: Pt = it && off ? [off[0] + it.w / 2, off[1] + it.h / 2] : [0, 0];
    names.push({ id, text: mk.label ?? "", at: project(base, markAt(mk)), kind: "thanh", off: center, visible });
    if (it) taken.push(glyphBox(it));
    if (visible && rect) {
      marked.push(rect);
      taken.push(rect);
      nameBoxes.set(id, rect);
    }
  }

  // Tên sông, biển, bãi triều, đất: thử vài chỗ quanh điểm đặt, chọn chỗ đầu tiên không đè quân, chữ, mũi tên và nằm
  // trọn trong khung; không có chỗ nào thì ẩn ở giai đoạn này.
  const tallKm = ((h / camera.k) * base.unitM) / 1000;
  const inView = (r: Rect) => r.x >= 4 && r.y >= 4 && r.x + r.w <= w - 4 && r.y + r.h <= h - 4;
  const pushName = (id: string, text: string, at: LonLat, kind: MapName["kind"], range: ViewRange) => {
    const mapAt = project(base, at);
    let chosen: Pt | null = null;
    if (tallKm >= (range.minKm ?? 0) && tallKm <= (range.maxKm ?? Infinity)) {
      const px = S.placeFont;
      const water = kind === "song" || kind === "bien" || kind === "old";
      // Biển, vùng đất viết giãn chữ.
      const spread = kind === "bien" ? 0.18 : kind === "vung" ? 0.1 : 0;
      const tw = measure(text, px, water ? "nuoc" : "dat") + text.length * px * spread;
      const [x, y] = toScreen(camera, w, h, mapAt);
      const step = px + 5;
      const tries: Pt[] = [
        [0, 0],
        [0, -step],
        [0, step],
        [tw * 0.35, 0],
        [-tw * 0.35, 0],
        [0, -2 * step],
        [0, 2 * step],
      ];
      for (const off of tries) {
        const rect: Rect = { x: x + off[0] - tw / 2 - 2, y: y + off[1] - px * 0.75, w: tw + 4, h: px * 1.3 };
        // Chừa khoảng quanh tên đất, để không đọc liền với tên quân ở cạnh hay ở dòng trên, dòng dưới.
        const roomy: Rect = { x: rect.x - WORD_GAP / 2, y: rect.y - 3, w: rect.w + WORD_GAP, h: rect.h + 6 };
        if (inView(rect) && !overlapsAny(roomy, taken, 0) && paths.every((pts) => hits(rect, pts, 3) === 0)) {
          chosen = off;
          taken.push(rect);
          nameBoxes.set(id, rect);
          break;
        }
      }
    }
    names.push({ id, text, at: mapAt, kind, off: chosen ?? [0, 0], visible: chosen !== null });
  };
  for (const p of battle.places) pushName(p.id, p.name, p.at, p.kind, p);
  for (const g of battle.oldGeo) {
    const at = g.labelAt ?? (g.ring ? centerOf(g.ring) : null);
    if (at) pushName(`old-${g.id}`, g.label, at, "old", g);
  }
  return { items, offsets, names, nameBoxes };
}

/** Hộp chữ trên màn hình. */
export function labelBox(it: LabelInput, offsets: ReadonlyMap<string, Pt>): Rect {
  const [x, y] = offsets.get(it.id) ?? [0, 0];
  return { x: it.at[0] + x, y: it.at[1] + y, w: it.w, h: it.h };
}

/** Hộp ký hiệu trên màn hình. */
export function glyphBox(it: LabelInput): Rect {
  return { x: it.at[0] + it.glyph.x, y: it.at[1] + it.glyph.y, w: it.glyph.w, h: it.glyph.h };
}

function centerOf(ring: readonly LonLat[]): LonLat {
  return centroid(ring.map((p) => [p[0], p[1]] as Pt));
}

/** Điểm đại diện của một dấu: điểm ghi sẵn, hoặc tâm vùng. */
function markAt(mark: Mark): LonLat {
  return mark.at ?? centerOf(mark.area ?? mark.line ?? []);
}

/** Hộp của dấu trên màn hình, tương đối với điểm đại diện. */
function markBox(mark: Mark, screen: (p: LonLat) => Pt, at: Pt, scale: number): Rect {
  const shape = mark.area ?? mark.line;
  if (!shape) return scaled(FORT_BOX, scale);
  const pts = shape.map(screen);
  const xs = pts.map((p) => p[0] - at[0]);
  const ys = pts.map((p) => p[1] - at[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Các điểm rải trong một vùng dấu, để chữ của quân ưu tiên tránh vùng đó. */
function areaPts(it: LabelInput): Avoid[] {
  if (!it.area) return [];
  const pts: Avoid[] = [];
  const { x, y, w, h } = it.glyph;
  for (let i = x + 4; i < x + w; i += 9) for (let j = y + 4; j < y + h; j += 9) pts.push({ p: [it.at[0] + i, it.at[1] + j], cost: 12 });
  return pts;
}
