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

/**
 * Khung cả nước: đất liền, quần đảo Hoàng Sa và quần đảo Trường Sa, đúng vị trí thật. Mép trên để ở 21,7° B cho hình đất
 * nước to hơn: nền trải ra ngoài vùng đặt điểm nên phần cực bắc vẫn hiện trọn, ở sau câu tóm tắt.
 */
export const TOAN_QUOC: [number, number, number, number] = [102.1, 7.5, 116.7, 21.7];
/** Lề nền vẽ thêm quanh vùng xem (px): bản đồ là nền trang nên trải ra ngoài vùng đặt điểm. */
export interface Le {
  l: number;
  t: number;
  r: number;
  b: number;
}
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

/** Đang ở mức nhìn cả nước (kể cả lúc đang lia tới hoặc rời đi): luôn có tên hai quần đảo và Biển Đông. */
export const mucCaNuoc = (p: Proj, c: Cam, aspect: number): boolean => c.w > camOf(p, "toan-quoc", aspect).w * 0.93;

/** Khung a phủ kín khung b (a không hẹp hơn b), nên tấm nền vẽ theo a dùng được khi xem b. */
export function thayRong(a: Cam, b: Cam, aspect: number): boolean {
  const [x, y] = [viewRect(a, aspect), viewRect(b, aspect)];
  return x[0] <= y[0] + 0.5 && x[1] <= y[1] + 0.5 && x[2] >= y[2] - 0.5 && x[3] >= y[3] - 0.5;
}

/** Khung nhìn bao cả hai khung (tấm nền khi lia từ khung này sang khung kia). */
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
