import { project, toScreen, type Cam, type Proj } from "./camera";

/**
 * Đặt nút bấm và tên điểm trên bản đồ (Phase 11). Thuần tính toán để test được ở mọi cỡ khung.
 * - Nút bấm của điểm là ô HIT×HIT quanh vị trí thật; hai nút chồng nhau thì đẩy ra, kèm nét dẫn về vị trí thật.
 * - Tên điểm (tên + năm) thử bốn phía quanh nút; không đủ chỗ thì bỏ dòng năm, rồi bỏ cả tên (nút vẫn bấm được).
 * - Chữ cố định (Quần đảo Hoàng Sa, Biển Đông) đặt trước, tránh ký hiệu điểm, thử lần lượt các chỗ đã cho; luôn hiện.
 */

export const HIT = 44;
/** Phần nhìn thấy của ký hiệu: tên điểm không được đè lên vùng này của điểm khác. */
export const MARK = 26;
export const NAME_H = 19;
export const SUB_H = 16;
const GAP = 4;
const EDGE = 4;

export type Rect = [number, number, number, number]; // x0, y0, x1, y1

export interface PointIn {
  id: string;
  x: number;
  y: number;
  name: string;
  sub: string;
}

export interface FixedIn {
  id: string;
  /** Các chỗ có thể đặt (tâm chữ, px), thử theo thứ tự. */
  at: [number, number][];
  text: string;
  h: number;
  /** Không đủ chỗ thì bỏ (chỉ cho khung vùng). */
  tuyChon?: boolean;
}

export interface PointOut {
  id: string;
  /** Tâm nút bấm (có thể đã đẩy khỏi vị trí thật). */
  bx: number;
  by: number;
  /** Vị trí thật. */
  x: number;
  y: number;
  leader: boolean;
  label: { x: number; y: number; w: number; showName: boolean; showSub: boolean; side: "r" | "l" | "t" | "b" } | null;
}

export interface FixedOut {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
  rect: Rect;
}

export interface LayoutOut {
  points: PointOut[];
  fixed: FixedOut[];
}

/**
 * Tên biển, đảo cùng các chỗ có thể đặt, theo khung nhìn đang xem. Khung cả nước (caNuoc) luôn có đủ ba tên; khung vùng
 * thì thấy quần đảo nào ghi tên quần đảo ấy.
 */
export function chuBienDao(p: Proj, c: Cam, W: number, H: number, caNuoc: boolean): FixedIn[] {
  const all = tenBienDao(p, c, W, H);
  if (caNuoc) return all;
  return all
    .map((f) => ({ ...f, tuyChon: f.id === "bien-dong", at: f.at.filter(([x, y]) => x > 0 && y > 0 && x < W && y < H) }))
    .filter((f) => f.at.length > 0);
}

function tenBienDao(p: Proj, c: Cam, W: number, H: number): FixedIn[] {
  const [hx, hy] = toScreen(c, W, H, project(p, [112.0, 16.45]));
  const [tx, ty] = toScreen(c, W, H, project(p, [114.2, 8.2]));
  const [, tn] = toScreen(c, W, H, project(p, [114.2, 11.4]));
  const bien: [number, number][] = [
    [112.6, 13.7],
    [111.6, 13.4],
    [113.6, 14.0],
    [112.6, 18.6],
  ];
  return [
    {
      id: "hoang-sa",
      text: "Quần đảo Hoàng Sa",
      h: 18,
      at: [
        [hx, hy + 24],
        [hx + 16, hy + 24],
        [hx + 30, hy + 24],
        [hx - 20, hy + 24],
        [hx - 40, hy + 24],
        [hx, hy - 24],
        [hx + 20, hy - 24],
      ],
    },
    {
      id: "truong-sa",
      text: "Quần đảo Trường Sa",
      h: 18,
      at: [0, -14, -28, -42].flatMap((dx) => [
        [tx + dx, ty + 4] as [number, number],
        [tx + dx, tn - 12] as [number, number],
      ]),
    },
    { id: "bien-dong", text: "Biển Đông", h: 18, at: bien.map((ll) => toScreen(c, W, H, project(p, ll))) },
  ];
}

export const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const inside = (r: Rect, W: number, H: number) => r[0] >= EDGE && r[1] >= EDGE && r[2] <= W - EDGE && r[3] <= H - EDGE;
const around = (x: number, y: number, s: number): Rect => [x - s / 2, y - s / 2, x + s / 2, y + s / 2];

/** Đẩy các nút chồng nhau ra cho mỗi nút có ô HIT riêng, giữ trong khung. */
export function separate(pts: { x: number; y: number }[], W: number, H: number): { bx: number; by: number }[] {
  const b = pts.map((p) => ({ bx: p.x, by: p.y }));
  const min = HIT + 1;
  for (let iter = 0; iter < 60; iter++) {
    let moved = false;
    for (let i = 0; i < b.length; i++)
      for (let j = i + 1; j < b.length; j++) {
        let dx = b[j].bx - b[i].bx;
        let dy = b[j].by - b[i].by;
        // Ô vuông: chồng khi cả hai trục đều gần hơn min.
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) dy = 1;
        // Đẩy theo trục cần ít dịch hơn.
        if (min - Math.abs(dx) < min - Math.abs(dy)) {
          const push = (min - Math.abs(dx)) / 2 + 0.5;
          dx = Math.sign(dx) || 1;
          b[i].bx -= dx * push;
          b[j].bx += dx * push;
        } else {
          const push = (min - Math.abs(dy)) / 2 + 0.5;
          dy = Math.sign(dy) || 1;
          b[i].by -= dy * push;
          b[j].by += dy * push;
        }
        moved = true;
      }
    for (const q of b) {
      q.bx = Math.min(W - HIT / 2, Math.max(HIT / 2, q.bx));
      q.by = Math.min(H - HIT / 2, Math.max(HIT / 2, q.by));
    }
    if (!moved) break;
  }
  return b;
}

/**
 * measure(text, kind) trả bề ngang chữ (px). blocked: các vùng cố định không được đè (ô phụ, nút góc...).
 * Thứ tự điểm trong pts là thứ tự ưu tiên đặt tên.
 */
export function layoutMap(
  pts: PointIn[],
  fixed: FixedIn[],
  W: number,
  H: number,
  blocked: Rect[],
  measure: (text: string, kind: "name" | "sub" | "fixed") => number,
): LayoutOut {
  const taken: Rect[] = [...blocked];
  const sep = separate(pts, W, H);
  const marks = sep.map((b) => around(b.bx, b.by, MARK));
  const fixedOut: FixedOut[] = [];
  for (const f of fixed) {
    const w = measure(f.text, "fixed");
    let best: FixedOut | null = null;
    for (const [ax, ay] of f.at) {
      // Sát mép thì dịch chữ vào trong cho trọn tên.
      const x = Math.min(W - EDGE - w / 2, Math.max(EDGE + w / 2, ax));
      const y = Math.min(H - EDGE - f.h / 2, Math.max(EDGE + f.h / 2, ay));
      const rect: Rect = [x - w / 2, y - f.h / 2, x + w / 2, y + f.h / 2];
      const cand = { id: f.id, text: f.text, x, y, w, rect };
      if (!best && !f.tuyChon) best = cand;
      if (inside(rect, W, H) && ![...taken, ...marks].some((t) => overlaps(t, rect))) {
        best = cand;
        break;
      }
    }
    if (best) {
      fixedOut.push(best);
      taken.push(best.rect);
    }
  }

  // Tên điểm không đè lên ký hiệu của điểm khác lẫn chính nó, cũng không đè chữ cố định.
  const labelTaken: Rect[] = [...taken, ...marks];
  const out: PointOut[] = pts.map((p, i) => ({
    id: p.id,
    x: p.x,
    y: p.y,
    bx: sep[i].bx,
    by: sep[i].by,
    leader: Math.hypot(sep[i].bx - p.x, sep[i].by - p.y) > 6,
    label: null,
  }));

  pts.forEach((p, i) => {
    const { bx, by } = sep[i];
    const nameW = measure(p.name, "name");
    const subW = p.sub ? measure(p.sub, "sub") : 0;
    for (const withSub of p.sub ? [true, false] : [false]) {
      const w = Math.max(nameW, withSub ? subW : 0);
      const h = NAME_H + (withSub ? SUB_H : 0);
      const off = MARK / 2 + GAP;
      const cands: { side: "r" | "l" | "t" | "b"; rect: Rect }[] = [
        { side: "r", rect: [bx + off, by - NAME_H / 2 - 1, bx + off + w, by - NAME_H / 2 - 1 + h] },
        { side: "l", rect: [bx - off - w, by - NAME_H / 2 - 1, bx - off, by - NAME_H / 2 - 1 + h] },
        { side: "t", rect: [bx - w / 2, by - off - h, bx + w / 2, by - off] },
        { side: "b", rect: [bx - w / 2, by + off, bx + w / 2, by + off + h] },
      ];
      const own = marks[i];
      const hit = cands.find(
        (c) => inside(c.rect, W, H) && !labelTaken.some((t) => t !== own && overlaps(t, c.rect)) && !overlaps(c.rect, own),
      );
      if (hit) {
        out[i].label = { x: hit.rect[0], y: hit.rect[1], w, showName: true, showSub: withSub, side: hit.side };
        labelTaken.push(hit.rect);
        return;
      }
    }
  });

  return { points: out, fixed: fixedOut };
}
