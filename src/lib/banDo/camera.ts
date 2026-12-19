import type { Khung, LonLat } from "./types";

/** Phép chiếu của nền (km quanh tâm), khớp scripts/ban-do/dung-nen.mjs. */
export interface Proj {
  lon0: number;
  lat0: number;
  kx: number;
  ky: number;
}

/** Khung nhìn: tâm (km) và bề ngang (km); bề cao suy từ tỉ lệ khung. */
export interface Cam {
  cx: number;
  cy: number;
  w: number;
}

/** Khung cả nước: đất liền và quần đảo Hoàng Sa; Trường Sa ở ô phụ góc dưới phải. */
export const TOAN_QUOC: [number, number, number, number] = [102.1, 8.2, 113.3, 23.45];
/** Khung ô phụ Trường Sa. */
export const O_TRUONG_SA: [number, number, number, number] = [111.4, 7.2, 116.4, 11.9];
/** Dưới bề ngang này (km) thì vẽ núi mức "gần". */
export const NUI_GAN_DUOI_KM = 760;

export const project = (p: Proj, [lon, lat]: LonLat): [number, number] => [(lon - p.lon0) * p.kx, (p.lat0 - lat) * p.ky];

export function boxKm(p: Proj, [w, s, e, n]: [number, number, number, number]): [number, number, number, number] {
  const [x0, y0] = project(p, [w, n]);
  const [x1, y1] = project(p, [e, s]);
  return [x0, y0, x1, y1];
}

/** Khung nhìn ôm trọn hộp km, chừa lề pad (tỉ lệ) mỗi phía, theo tỉ lệ khung aspect = rộng / cao. */
export function fitBox([x0, y0, x1, y1]: [number, number, number, number], aspect: number, pad = 0.06): Cam {
  const bw = (x1 - x0) * (1 + 2 * pad);
  const bh = (y1 - y0) * (1 + 2 * pad);
  const w = Math.max(bw, bh * aspect);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w };
}

export const khungBox = (k: Khung): [number, number, number, number] => (k === "toan-quoc" ? TOAN_QUOC : k);

export function camOf(p: Proj, k: Khung, aspect: number): Cam {
  return fitBox(boxKm(p, khungBox(k)), aspect, k === "toan-quoc" ? 0.02 : 0.06);
}

/** Hộp km mà khung nhìn đang thấy. */
export function viewRect(c: Cam, aspect: number): [number, number, number, number] {
  const h = c.w / aspect;
  return [c.cx - c.w / 2, c.cy - h / 2, c.cx + c.w / 2, c.cy + h / 2];
}

/** Khung nhìn bao cả hai khung (dùng làm viewBox khi lia từ khung này sang khung kia). */
export function unionCam(a: Cam, b: Cam, aspect: number): Cam {
  const ra = viewRect(a, aspect);
  const rb = viewRect(b, aspect);
  return fitBox(
    [Math.min(ra[0], rb[0]), Math.min(ra[1], rb[1]), Math.max(ra[2], rb[2]), Math.max(ra[3], rb[3])],
    aspect,
    0,
  );
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Nội suy khung nhìn: bề ngang theo cấp số nhân để phóng đều tay, tâm theo bề ngang để điểm đích không trôi. */
export function lerpCam(a: Cam, b: Cam, t: number): Cam {
  const e = ease(Math.min(1, Math.max(0, t)));
  const w = a.w * (b.w / a.w) ** e;
  // Tâm đi theo tỉ lệ thay đổi bề ngang (khi bề ngang khác nhau) để chuyển động trông như lia và phóng cùng lúc.
  const f = Math.abs(a.w - b.w) > 1e-6 ? (w - a.w) / (b.w - a.w) : e;
  return { cx: a.cx + (b.cx - a.cx) * f, cy: a.cy + (b.cy - a.cy) * f, w };
}

/** Thời gian lia (ms): xa hoặc phóng nhiều thì lâu hơn một chút, tối đa 1,4 s. */
export function flyMs(a: Cam, b: Cam): number {
  const zoom = Math.abs(Math.log(b.w / a.w));
  const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy) / Math.max(a.w, b.w);
  return Math.round(Math.min(1400, 700 + zoom * 260 + dist * 500));
}

/** Đổi km sang px trong khung W×H. */
export function toScreen(c: Cam, W: number, H: number, [x, y]: [number, number]): [number, number] {
  const k = W / c.w;
  return [(x - c.cx) * k + W / 2, (y - c.cy) * k + H / 2];
}

/** CSS transform cho lớp nền đang vẽ theo khung base để trông như khung c. */
export function transformFor(base: Cam, c: Cam, W: number, H: number): string {
  const s = base.w / c.w;
  const [tx, ty] = toScreen(c, W, H, [base.cx - base.w / 2, base.cy - (base.w * H) / W / 2]);
  return `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`;
}

export function viewBoxOf(c: Cam, aspect: number): string {
  const [x0, y0, x1, y1] = viewRect(c, aspect);
  return `${x0.toFixed(2)} ${y0.toFixed(2)} ${(x1 - x0).toFixed(2)} ${(y1 - y0).toFixed(2)}`;
}
