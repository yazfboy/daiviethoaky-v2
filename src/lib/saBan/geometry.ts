import type { BaseMap, Box, LonLat } from "@/lib/saBan/types";

// Hình học của sa bàn (Phase 8): hàm thuần, không đụng DOM, có test.
// Ba hệ tọa độ:
//   - [kinh độ, vĩ độ] trong dữ liệu trận;
//   - tọa độ nền: đơn vị 100 m, gốc ở góc trên trái file nền (BaseMap.size);
//   - tọa độ màn hình: px trong khung bản đồ, theo khung nhìn (cx, cy, k): điểm nền (cx, cy) nằm giữa khung,
//     k là số px của một đơn vị nền.

export type Pt = [number, number];

export interface Camera {
  cx: number;
  cy: number;
  k: number;
}

export interface Pad {
  t: number;
  r: number;
  b: number;
  l: number;
}

/** Chiếu [kinh độ, vĩ độ] sang tọa độ nền (phép chiếu phẳng quanh vùng nhỏ, giống lúc dựng nền). */
export function project(base: Pick<BaseMap, "bbox" | "size">, [lon, lat]: LonLat): Pt {
  const [w, s, e, n] = base.bbox;
  return [((lon - w) / (e - w)) * base.size[0], ((n - lat) / (n - s)) * base.size[1]];
}

/**
 * Khung nhìn vừa hộp [tây, nam, đông, bắc] trong khung w×h px, chừa lề pad. Không lộ phần ngoài file nền khi còn
 * tránh được (đẩy khung vào trong; hộp vẫn nằm trọn trong khung vì khung luôn rộng hơn hộp).
 */
export function fitCamera(base: Pick<BaseMap, "bbox" | "size">, box: Box, w: number, h: number, pad: Pad): Camera {
  const [x0, y0] = project(base, [box[0], box[3]]);
  const [x1, y1] = project(base, [box[2], box[1]]);
  const bw = Math.max(1e-6, x1 - x0);
  const bh = Math.max(1e-6, y1 - y0);
  const aw = Math.max(1, w - pad.l - pad.r);
  const ah = Math.max(1, h - pad.t - pad.b);
  const k = Math.min(aw / bw, ah / bh);
  // Tâm hộp rơi vào tâm vùng đã trừ lề.
  let cx = (x0 + x1) / 2 - (pad.l + aw / 2 - w / 2) / k;
  let cy = (y0 + y1) / 2 - (pad.t + ah / 2 - h / 2) / k;
  const [mw, mh] = base.size;
  const hw = w / (2 * k);
  const hh = h / (2 * k);
  cx = 2 * hw >= mw ? mw / 2 : Math.min(Math.max(cx, hw), mw - hw);
  cy = 2 * hh >= mh ? mh / 2 : Math.min(Math.max(cy, hh), mh - hh);
  return { cx, cy, k };
}

export function toScreen(cam: Camera, w: number, h: number, [x, y]: Pt): Pt {
  return [(x - cam.cx) * cam.k + w / 2, (y - cam.cy) * cam.k + h / 2];
}

/** Đường cong mềm đi qua các điểm (Catmull-Rom đều, đổi sang Bézier bậc ba), lấy mẫu mỗi khoảng `step`. */
export function smoothLine(pts: readonly Pt[], step: number): Pt[] {
  if (pts.length < 2) return pts.map((p) => [p[0], p[1]] as Pt);
  const out: Pt[] = [[pts[0][0], pts[0][1]]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      out.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]]);
    }
  }
  return out;
}

function cumulative(line: readonly Pt[]): number[] {
  const cum = [0];
  for (let i = 1; i < line.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  return cum;
}

/** Đường đi của một đạo quân dọc mũi tên: cùng đường cong với mũi tên, lấy điểm dày, kèm độ dài cộng dồn. */
export interface Track {
  pts: Pt[];
  cum: number[];
  total: number;
}

export function trackOf(path: readonly Pt[], step = 0.25): Track {
  const pts = smoothLine(path, step);
  const cum = cumulative(pts);
  return { pts, cum, total: cum[cum.length - 1] };
}

/** Điểm ở độ dài s dọc đường (kẹp trong [0, total]). */
export function pointAlong(t: Track, s: number): Pt {
  if (s <= 0) return t.pts[0];
  if (s >= t.total) return t.pts[t.pts.length - 1];
  let lo = 0;
  let hi = t.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t.cum[mid] < s) lo = mid;
    else hi = mid;
  }
  const u = (s - t.cum[lo]) / (t.cum[hi] - t.cum[lo] || 1);
  const a = t.pts[lo];
  const b = t.pts[hi];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

/** Độ dài dọc đường tới điểm trên đường gần p nhất. */
export function closestArc(t: Track, p: Pt): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1];
    const b = t.pts[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    const d = Math.hypot(p[0] - (a[0] + u * dx), p[1] - (a[1] + u * dy));
    if (d < bestD) {
      bestD = d;
      best = t.cum[i - 1] + u * (t.cum[i] - t.cum[i - 1]);
    }
  }
  return best;
}

export interface DrawStep {
  /** Giây kể từ lúc đổi giai đoạn. */
  start: number;
  dur: number;
}

/**
 * Lịch vẽ mũi tên trong một giai đoạn: mũi sau bắt đầu sau mũi trước `gap` giây; một đạo quân đi nhiều mũi tên thì
 * mũi sau chờ mũi trước của nó vẽ xong. Mũi dài vẽ lâu hơn (tính theo px trên màn hình) để tốc độ đi đều nhau.
 */
export function drawSchedule(
  moves: readonly { units?: readonly string[]; lenPx: number }[],
  t0: number,
  gap: number,
): DrawStep[] {
  const free = new Map<string, number>();
  const out: DrawStep[] = [];
  moves.forEach((mv, i) => {
    const dur = Math.min(1.6, Math.max(0.75, 0.55 + mv.lenPx / 420));
    let start = i === 0 ? t0 : out[i - 1].start + gap;
    for (const u of mv.units ?? []) start = Math.max(start, free.get(u) ?? 0);
    for (const u of mv.units ?? []) free.set(u, start + dur);
    out.push({ start, dur });
  });
  return out;
}

/** Kích thước mũi tên, tính bằng px màn hình. */
export interface ArrowStyle {
  /** Bề rộng thân ở đuôi và ở chân mũi (thân thon dần từ đuôi). */
  tail: number;
  shaft: number;
  headLen: number;
  headW: number;
}

/** Hình mũi tên, tọa độ nền (vẽ trong nhóm bản đồ, đã chia cho k của khung nhìn đích). */
export interface ArrowShape {
  /** Thân thon và mũi liền một khối: mũi tên chắc chắn (tô đặc khi tiến, chỉ viền khi rút). */
  body: string;
  /** Riêng phần mũi: mũi tên gần đúng có thân nét đứt và mũi riêng. */
  head: string;
  /** Đường giữa từ đuôi tới chân mũi (thân nét đứt của mũi tên gần đúng). */
  shaft: string;
  /** Đường giữa từ đuôi tới quá đỉnh mũi một chút: mặt nạ vẽ dần. */
  spine: string;
  /** Bề rộng nét mặt nạ (tọa độ nền), đủ phủ hết mũi. */
  revealW: number;
  /** Bề rộng thân nét đứt và nhịp nét đứt (tọa độ nền). */
  dashW: number;
  dash: string;
  /** Các điểm dọc đường giữa (tọa độ nền), để chữ tránh đè lên mũi tên. */
  samples: Pt[];
}

const f2 = (v: number) => (Math.round(v * 100) / 100).toString();
const pathOf = (pts: readonly Pt[], close = false) =>
  pts.map((p, i) => `${i === 0 ? "M" : "L"}${f2(p[0])} ${f2(p[1])}`).join("") + (close ? "Z" : "");

/**
 * Dựng mũi tên dọc đường `path` (tọa độ nền) ở độ phóng k: bề rộng tính bằng px rồi đổi về tọa độ nền, nên khi khung
 * nhìn dừng ở giai đoạn đó, mũi tên có đúng cỡ px đã định dù bản đồ phóng to hay nhỏ.
 */
export function arrowShape(path: readonly Pt[], k: number, st: ArrowStyle, trimEnd = 0): ArrowShape | null {
  if (path.length < 2 || !(k > 0)) return null;
  let line = smoothLine(
    path.map(([x, y]) => [x * k, y * k] as Pt),
    2,
  );
  let cum = cumulative(line);
  // Có đạo quân đi theo thì mũi tên dừng trước ký hiệu một đoạn trimEnd px, để mũi không bị ký hiệu che.
  if (trimEnd > 0 && cum[cum.length - 1] - trimEnd > 12) {
    const cut = cum[cum.length - 1] - trimEnd;
    const i = cum.findIndex((c) => c >= cut);
    const u = (cut - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const a = line[i - 1];
    const b = line[i];
    line = [...line.slice(0, i), [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]];
    cum = cumulative(line);
  }
  const total = cum[cum.length - 1];
  if (total < 6) return null;
  const headLen = Math.min(st.headLen, total * 0.45);
  const shrink = headLen / st.headLen;
  const headW = Math.max(st.shaft + 2, st.headW * Math.sqrt(shrink));
  const baseS = total - headLen;

  const tangentAt = (i: number): Pt => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  };
  // Điểm và hướng tại độ dài s dọc đường.
  const pointAt = (s: number): { p: Pt; t: Pt } => {
    let i = 1;
    while (i < line.length - 1 && cum[i] < s) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const u = Math.min(1, Math.max(0, (s - cum[i - 1]) / seg));
    const a = line[i - 1];
    const b = line[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], t: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
  };

  const left: Pt[] = [];
  const right: Pt[] = [];
  const shaftPts: Pt[] = [];
  for (let i = 0; i < line.length && cum[i] < baseS; i++) {
    const t = tangentAt(i);
    const w = st.tail + (st.shaft - st.tail) * Math.pow(cum[i] / baseS, 0.6);
    left.push([line[i][0] - t[1] * (w / 2), line[i][1] + t[0] * (w / 2)]);
    right.push([line[i][0] + t[1] * (w / 2), line[i][1] - t[0] * (w / 2)]);
    shaftPts.push(line[i]);
  }
  const { p: base, t: tb } = pointAt(baseS);
  const nb: Pt = [-tb[1], tb[0]];
  left.push([base[0] + nb[0] * (st.shaft / 2), base[1] + nb[1] * (st.shaft / 2)]);
  right.push([base[0] - nb[0] * (st.shaft / 2), base[1] - nb[1] * (st.shaft / 2)]);
  shaftPts.push(base);
  const tip = line[line.length - 1];
  const hl: Pt = [base[0] + nb[0] * (headW / 2), base[1] + nb[1] * (headW / 2)];
  const hr: Pt = [base[0] - nb[0] * (headW / 2), base[1] - nb[1] * (headW / 2)];
  const tEnd = tangentAt(line.length - 1);
  const over: Pt = [tip[0] + tEnd[0] * 3, tip[1] + tEnd[1] * 3];

  const toMap = (pts: readonly Pt[]) => pts.map(([x, y]) => [x / k, y / k] as Pt);
  const body = pathOf(toMap([...left, hl, tip, hr, ...right.reverse()]), true);
  const head = pathOf(toMap([hl, tip, hr]), true);
  // Lấy thưa các điểm cho test va chạm chữ (mỗi ~8 px).
  const samples: Pt[] = [];
  for (let s = 0; s <= total; s += 8) samples.push(pointAt(s).p);
  samples.push(tip);
  return {
    body,
    head,
    shaft: pathOf(toMap(shaftPts)),
    spine: pathOf(toMap([...line, over])),
    revealW: (headW + 8) / k,
    dashW: (st.shaft * 0.85) / k,
    dash: `${f2(9 / k)} ${f2(5 / k)}`,
    samples: toMap(samples),
  };
}

/** Điểm nằm trong đa giác (tia cắt). */
export function insidePolygon(ring: readonly Pt[], [x, y]: Pt): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Số ngẫu nhiên giả cố định theo (i, j): vẽ lại cho ra cùng hình. */
function jitter(i: number, j: number): number {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Bãi cọc: các nét gạch chéo ngắn rải đều trong vùng `ring` (tọa độ nền), khoảng cách và độ dài tính bằng px ở độ
 * phóng k. Một path nhiều đoạn: vẽ dần bằng pathLength thì cọc hiện lần lượt từng hàng.
 */
export function stakeStrokes(ring: readonly Pt[], k: number, gap = 6.5, len = 8): string {
  if (ring.length < 3 || !(k > 0)) return "";
  const px = ring.map(([x, y]) => [x * k, y * k] as Pt);
  const xs = px.map((p) => p[0]);
  const ys = px.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const segs: Pt[][] = [];
  const rowGap = gap * 0.85;
  let row = 0;
  for (let y = minY + rowGap / 2; y < maxY; y += rowGap, row++) {
    let col = 0;
    for (let x = minX + ((row % 2) * gap) / 2 + gap / 3; x < maxX; x += gap, col++) {
      const jx = x + (jitter(row, col) - 0.5) * gap * 0.35;
      const jy = y + (jitter(col, row) - 0.5) * rowGap * 0.3;
      if (!insidePolygon(px, [jx, jy])) continue;
      const dx = len * 0.22;
      const dy = len * 0.48;
      segs.push([
        [jx - dx, jy + dy],
        [jx + dx, jy - dy],
      ]);
    }
  }
  // Ít nhất một cọc cho vùng rất nhỏ.
  if (segs.length === 0) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    segs.push([
      [cx - len * 0.22, cy + len * 0.48],
      [cx + len * 0.22, cy - len * 0.48],
    ]);
  }
  return segs.map((s) => pathOf(s.map(([x, y]) => [x / k, y / k] as Pt))).join("");
}

// ───────────── Đặt chữ ─────────────

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelInput {
  id: string;
  /** Vị trí ký hiệu trên màn hình. */
  at: Pt;
  /** Hộp ký hiệu, tương đối với `at`. */
  glyph: Rect;
  /** Cỡ hộp chữ. */
  w: number;
  h: number;
}

export type LabelSide = "r" | "l" | "t" | "b" | "tr" | "br" | "tl" | "bl";

const SIDES: LabelSide[] = ["r", "l", "b", "t", "tr", "br", "tl", "bl"];

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function outside(r: Rect, view: { w: number; h: number }, margin: number): number {
  const x0 = Math.max(r.x, margin);
  const y0 = Math.max(r.y, margin);
  const x1 = Math.min(r.x + r.w, view.w - margin);
  const y1 = Math.min(r.y + r.h, view.h - margin);
  const inside = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  return r.w * r.h - inside;
}

/** Hộp chữ (góc trên trái, tương đối với vị trí ký hiệu) cho từng phía. */
function candidate(side: LabelSide, g: Rect, w: number, h: number, gap: number): Pt {
  const cy = g.y + g.h / 2 - h / 2;
  const cx = g.x + g.w / 2 - w / 2;
  switch (side) {
    case "r":
      return [g.x + g.w + gap, cy];
    case "l":
      return [g.x - gap - w, cy];
    case "t":
      return [cx, g.y - gap - h];
    case "b":
      return [cx, g.y + g.h + gap];
    case "tr":
      return [g.x + g.w - 2, g.y - h + 2];
    case "br":
      return [g.x + g.w - 2, g.y + g.h - 2];
    case "tl":
      return [g.x - w + 2, g.y - h + 2];
    case "bl":
      return [g.x - w + 2, g.y + g.h - 2];
  }
}

/**
 * Đặt chữ cho các ký hiệu theo thứ tự ưu tiên của mảng: thử tám phía, chọn phía ít đè lên chữ đã đặt, lên ký hiệu
 * khác, lên mũi tên (các điểm `avoid`) và ít tràn ra ngoài khung nhất. Trả về góc trên trái hộp chữ, tương đối với
 * ký hiệu.
 */
export function placeLabels(
  items: readonly LabelInput[],
  avoid: readonly Pt[],
  view: { w: number; h: number },
  gap = 4,
): Map<string, Pt> {
  const glyphs: Rect[] = items.map((it) => ({ x: it.at[0] + it.glyph.x, y: it.at[1] + it.glyph.y, w: it.glyph.w, h: it.glyph.h }));
  const placed: Rect[] = [];
  const out = new Map<string, Pt>();
  items.forEach((it, idx) => {
    let best: { cost: number; off: Pt; rect: Rect } | null = null;
    SIDES.forEach((side, order) => {
      const raw = candidate(side, it.glyph, it.w, it.h, gap);
      // Hộp chữ tràn mép khung thì đẩy vào trong (chữ không bị cắt); nếu vì thế đè lên chính ký hiệu thì bị phạt.
      const m = 4;
      const x0 = it.at[0] + raw[0];
      const y0 = it.at[1] + raw[1];
      const nx = it.w + 2 * m > view.w ? x0 : Math.min(Math.max(x0, m), view.w - m - it.w);
      const ny = it.h + 2 * m > view.h ? y0 : Math.min(Math.max(y0, m), view.h - m - it.h);
      const off: Pt = [nx - it.at[0], ny - it.at[1]];
      const rect: Rect = { x: nx, y: ny, w: it.w, h: it.h };
      let cost = order * 0.6 + overlap(rect, glyphs[idx]) * 6;
      for (const p of placed) cost += overlap(rect, p) * 3;
      glyphs.forEach((g, gi) => {
        if (gi === idx) return;
        cost += overlap(rect, g) * 6;
        // Chữ sát ký hiệu của quân khác thì dễ đọc nhầm là chữ của quân ấy.
        if (overlap(rect, { x: g.x - 7, y: g.y - 7, w: g.w + 14, h: g.h + 14 }) > 0) cost += 160;
      });
      for (const [x, y] of avoid) {
        // Chữ có viền giấy nên vắt qua mũi tên vẫn đọc được: phạt nhẹ hơn đọc nhầm chủ.
        if (x > rect.x - 2 && x < rect.x + rect.w + 2 && y > rect.y - 2 && y < rect.y + rect.h + 2) cost += 12;
      }
      cost += outside(rect, view, 4) * 4;
      if (!best || cost < best.cost) best = { cost, off, rect };
    });
    const chosen = best as { cost: number; off: Pt; rect: Rect } | null;
    if (chosen) {
      placed.push(chosen.rect);
      out.set(it.id, chosen.off);
    }
  });
  return out;
}

/** Chữ dài hơn `max` ký tự thì xuống hai dòng ở khoảng trắng gần giữa nhất. */
export function splitLabel(text: string, max = 18): string[] {
  if (text.length <= max) return [text];
  const mid = text.length / 2;
  let cut = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === " " && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  }
  return cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
}

/** Hộp có đè lên nhau quá tỉ lệ `ratio` diện tích của `a`. */
export function overlapsAny(a: Rect, others: readonly Rect[], ratio = 0.12): boolean {
  const area = a.w * a.h || 1;
  return others.some((o) => overlap(a, o) / area > ratio);
}

/** Thước tỉ lệ: độ dài tròn (km) gần với `targetPx` nhất ở độ phóng k (unitM mét mỗi đơn vị nền). */
export function scaleBar(k: number, unitM: number, targetPx = 72): { km: number; px: number } {
  const pxPerKm = (1000 / unitM) * k;
  const steps = [0.5, 1, 2, 5, 10, 20, 50];
  let km = steps[0];
  for (const s of steps) if (Math.abs(s * pxPerKm - targetPx) < Math.abs(km * pxPerKm - targetPx)) km = s;
  return { km, px: km * pxPerKm };
}

/** Tâm khối đơn giản của một vòng điểm. */
export function centroid(ring: readonly Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
  }
  return [x / (ring.length || 1), y / (ring.length || 1)];
}
