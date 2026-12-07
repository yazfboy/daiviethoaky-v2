import { project, type Pt } from "@/lib/saBan/geometry";
import type { BaseMap, BattleData } from "@/lib/saBan/types";

// Đọc lại hình nước của file nền để kiểm dữ liệu trận (Phase 8): thủy quân phải ở trên nước, bộ binh ở trên cạn.
// Chỉ dùng trong test và lúc soạn dữ liệu, không tải ở trình duyệt.

/** Các vòng tọa độ của một path SVG kiểu file nền (M/m, L/l, H/h, V/v, Z/z). */
export function pathRings(d: string, min = 3): Pt[][] {
  const rings: Pt[][] = [];
  let ring: Pt[] = [];
  let x = 0;
  let y = 0;
  let cmd = "";
  const tokens = d.match(/[MmLlHhVvZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  let i = 0;
  const num = () => Number(tokens[i++]);
  const close = () => {
    if (ring.length >= min) rings.push(ring);
    ring = [];
  };
  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[A-Za-z]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === "Z" || cmd === "z") {
        if (ring.length) [x, y] = ring[0];
        close();
        continue;
      }
      if (cmd === "M" || cmd === "m") close();
    }
    switch (cmd) {
      case "M":
        x = num();
        y = num();
        cmd = "L";
        break;
      case "m":
        x += num();
        y += num();
        cmd = "l";
        break;
      case "L":
        x = num();
        y = num();
        break;
      case "l":
        x += num();
        y += num();
        break;
      case "H":
        x = num();
        break;
      case "h":
        x += num();
        break;
      case "V":
        y = num();
        break;
      case "v":
        y += num();
        break;
      default:
        i++;
        continue;
    }
    ring.push([x, y]);
  }
  close();
  return rings;
}

/** Điểm nằm trong vùng tô theo luật evenodd của nhiều vòng. */
export function insideEvenOdd(rings: readonly Pt[][], [px, py]: Pt): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const [xa, ya] = ring[a];
      const [xb, yb] = ring[b];
      if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) inside = !inside;
    }
  }
  return inside;
}

/** Khoảng cách ngắn nhất từ điểm tới mép các vòng (đơn vị nền). */
export function edgeDistance(rings: readonly Pt[][], [px, py]: Pt): number {
  let best = Infinity;
  for (const ring of rings) {
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const [xa, ya] = ring[b];
      const [xb, yb] = ring[a];
      const dx = xb - xa;
      const dy = yb - ya;
      const len2 = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((px - xa) * dx + (py - ya) * dy) / len2));
      best = Math.min(best, Math.hypot(px - (xa + u * dx), py - (ya + u * dy)));
    }
  }
  return best;
}

/** Khoảng cách ngắn nhất từ điểm tới các đường gấp khúc hở (sông nhỏ vẽ nét), đơn vị nền. */
export function lineDistance(lines: readonly Pt[][], [px, py]: Pt): number {
  let best = Infinity;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [xa, ya] = line[i - 1];
      const dx = line[i][0] - xa;
      const dy = line[i][1] - ya;
      const u = Math.max(0, Math.min(1, ((px - xa) * dx + (py - ya) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(px - (xa + u * dx), py - (ya + u * dy)));
    }
  }
  return best;
}

export interface Wetness {
  /** Trên mặt nước ngày nay, bãi ngập hay vùng nước, bãi triều thời ấy. */
  wet: boolean;
  /** Cách mép nước gần nhất (đơn vị nền). */
  edge: number;
  /** Cách dòng sông nhỏ vẽ nét gần nhất (đơn vị nền): thuyền vẫn đi được ở đó. */
  river: number;
}

/**
 * Bộ đo "ướt hay khô" cho một trận: nước ngày nay, bãi ngập, cộng địa lý thời ấy của trận (hình trong nền hoặc vòng
 * tọa độ). Đầm lầy không tính là nước: quân bộ lội được, thuyền không vào được.
 */
export function wetness(base: BaseMap, battle: Pick<BattleData, "oldGeo">): (p: Pt) => Wetness {
  const water = pathRings(base.water);
  const flats = pathRings(base.flats);
  const rivers = pathRings(base.rivers, 2);
  const old = battle.oldGeo.flatMap((g) => {
    if (g.kind === "dam-lay") return [];
    if (g.shape && base.shapes?.[g.shape]) return pathRings(base.shapes[g.shape]);
    return g.ring ? [g.ring.map((p) => project(base, p))] : [];
  });
  const all = [water, flats, old].filter((r) => r.length > 0);
  return (p) => ({
    wet: all.some((r) => insideEvenOdd(r, p)),
    edge: Math.min(...all.map((r) => edgeDistance(r, p))),
    river: lineDistance(rivers, p),
  });
}
