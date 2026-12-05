// Sinh file public/trong-dong.svg: mặt trống đồng Đông Sơn tự vẽ bằng toán (phỏng theo bố cục trống Ngọc Lũ),
// không đồ lại ảnh chụp nào. Chạy: node scripts/ve-trong-dong.mjs
//
// File chứa một <symbol id="mat-trong"> dùng màu currentColor, để giao diện nhúng bằng <svg><use href="/trong-dong.svg#mat-trong"/>
// và tô màu theo từng màn (đồng thau trên sơn then ở màn chọn nhân vật, mực nhạt trên giấy dó ở màn chat).
// Hệ tọa độ: tâm (0,0), bán kính 500. Họa tiết hình đặt theo tọa độ cục bộ: x là chiều tiếp tuyến (x âm = hướng ngược
// chiều kim đồng hồ, tức hướng người và chim đi/bay như trên trống thật), y âm là hướng ra mép trống.

import { writeFileSync } from "node:fs";
import path from "node:path";

const f = (n, p = 1) => {
  const k = 10 ** p;
  const v = Math.round(n * k) / k;
  return (Object.is(v, -0) ? 0 : v).toString();
};
const rad = (d) => (d * Math.PI) / 180;
const polar = (r, deg) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))];
const pt = (r, deg, p = 1) => {
  const [x, y] = polar(r, deg);
  return `${f(x, p)},${f(y, p)}`;
};

/** Đặt một hình (mảng lệnh tuyệt đối) ở bán kính r, góc deg (0 = 12 giờ, theo chiều kim đồng hồ), tỉ lệ s. */
function place(cmds, r, deg, s = 1) {
  const c = Math.cos(rad(deg));
  const sn = Math.sin(rad(deg));
  const tp = (x, y) => {
    const X = x * s;
    const Y = y * s - r;
    return `${f(X * c - Y * sn, 0)},${f(X * sn + Y * c, 0)}`; // làm tròn số nguyên: sai số < 1px khi hiển thị
  };
  let d = "";
  for (const k of cmds) {
    const t = k[0];
    if (t === "M" || t === "L") d += t + tp(k[1], k[2]);
    else if (t === "Q") d += `Q${tp(k[1], k[2])} ${tp(k[3], k[4])}`;
    else if (t === "C") d += `C${tp(k[1], k[2])} ${tp(k[3], k[4])} ${tp(k[5], k[6])}`;
    else if (t === "O") {
      // vòng tròn: tính tâm sau khi xoay rồi vẽ bằng hai cung tương đối (vòng tròn xoay vẫn là chính nó)
      const X = k[1] * s;
      const Y = k[2] * s - r;
      const cx = X * c - Y * sn;
      const cy = X * sn + Y * c;
      const rr = k[3] * s;
      d += `M${f(cx + rr, 0)},${f(cy, 0)}a${f(rr)} ${f(rr)} 0 1 0 ${f(-2 * rr)},0a${f(rr)} ${f(rr)} 0 1 0 ${f(2 * rr)},0`;
    } else if (t === "Z") d += "Z";
  }
  return d;
}
const ring = (r) => `M${r},0A${r} ${r} 0 1 0 ${-r},0A${r} ${r} 0 1 0 ${r},0`;
const around = (n, fn) => {
  let d = "";
  for (let i = 0; i < n; i++) d += fn((i * 360) / n, i);
  return d;
};
/** Chấm tròn = đoạn thẳng dài 0 với đầu tròn (vẽ trong path có stroke-width bằng đường kính chấm). */
const dot = (r, deg) => `M${pt(r, deg)}h0`;

// ── Hình: phần khối (fill) và phần nét (line) ──
const LAC = {
  // chim Lạc bay: mỏ dài, mào vắt ngược, cánh giương cao, đuôi xòe
  fill: [["M", -50, -3], ["L", -30, -6.5], ["Q", -27, -10, -23, -9], ["Q", -12, -18, 2, -21.5], ["Q", -9, -13, -16, -6],
    ["Q", -8, -6.5, -3, -7.5], ["Q", 5, -26, 27, -35], ["Q", 15, -21, 14, -7], ["Q", 20, -6.5, 26, -8.5],
    ["L", 53, -18], ["L", 44, -9.5], ["L", 57, -6], ["L", 44, -3], ["L", 52, 4.5], ["L", 26, 2.5],
    ["Q", 6, 6.5, -14, 3], ["Q", -22, 1, -26, -0.5], ["L", -30, -1.2], ["Z"],
    ["M", -1, 3.5], ["Q", 9, 13, 23, 18], ["Q", 15, 9, 13, 3.8], ["Z"]],
  line: [["M", 1, -10], ["L", 12, -24], ["M", 5, -9], ["L", 15, -21], ["M", 6, 3], ["L", 2, 9]],
};
const DEER = {
  // hươu sừng nhánh
  fill: [["M", -13, -12], ["Q", -16, -22, -6, -22], ["L", 9, -22], ["Q", 16, -21, 14, -12], ["Q", 0, -9, -13, -12], ["Z"],
    ["M", -11, -20], ["Q", -15, -27, -16, -31], ["L", -24, -29], ["L", -17, -35.5], ["Q", -11.5, -30, -7, -21], ["Z"]],
  line: [["M", -12, 0], ["L", -11, -12], ["M", -8, 0], ["L", -9, -12], ["M", 8, 0], ["L", 7, -12], ["M", 12, 0], ["L", 10.5, -12],
    ["M", -16.5, -34.5], ["Q", -15, -42, -9, -47], ["M", -15, -40], ["L", -10, -39.5], ["M", -13, -44], ["L", -7, -44.5],
    ["M", 14, -18], ["L", 18.5, -20.5]],
};
const HERON = {
  // chim mỏ dài đứng
  fill: [["M", -10, -12], ["Q", -2, -22, 12, -15], ["L", 18, -13], ["L", 11, -11.5], ["Q", 4, -8, -6, -9.5], ["Z"],
    ["O", -10.5, -28.5, 2.8]],
  line: [["M", -2, 0], ["L", -3, -10], ["M", 3, 0], ["L", 2, -10], ["M", -8, -14], ["Q", -12.5, -20, -10.5, -26],
    ["M", -13, -28.6], ["L", -27, -25.5]],
};
const DANCER = {
  // người hóa trang lông chim
  fill: [["M", -7, -10], ["L", 7, -10], ["L", 2.5, -23], ["L", -3, -23], ["Z"], ["O", 0, -26.5, 3.2],
    ["M", -1.5, -29.5], ["Q", 3, -44, 18, -49], ["Q", 10, -41, 7, -35], ["Q", 15, -39, 23, -41], ["Q", 13, -32, 2, -29], ["Z"]],
  line: [["M", -3.5, 0], ["L", -0.8, -10], ["L", 2.5, 0], ["M", -2, -20.5], ["L", -10, -17], ["L", -15, -20],
    ["M", 2, -20.5], ["L", 8.5, -17], ["M", -2.6, -28.8], ["L", -8, -34]],
};
const HOUSE = {
  // nhà sàn mái cong hình thuyền
  fill: [["M", -40, -41], ["Q", -20, -24, 0, -25], ["Q", 20, -24, 40, -41], ["Q", 18, -33, 0, -34.5], ["Q", -18, -33, -40, -41], ["Z"],
    ["M", -25, -15.5], ["L", 25, -15.5], ["L", 25, -13], ["L", -25, -13], ["Z"]],
  line: [["M", -18, 0], ["L", -18, -13], ["M", -6, 0], ["L", -6, -13], ["M", 6, 0], ["L", 6, -13], ["M", 18, 0], ["L", 18, -13],
    ["M", -20, -15.5], ["L", -20, -25.5], ["M", 20, -15.5], ["L", 20, -25.5], ["M", -9, -25], ["L", -9, -33], ["M", 9, -25], ["L", 9, -33]],
};

// ── Ngôi sao 14 cánh, giữa các cánh là họa tiết lông công (chữ V lồng nhau) ──
let star = "";
for (let i = 0; i < 14; i++) {
  const a = (i * 360) / 14;
  star += `M${pt(15, a - 9.5)}L${pt(64, a)}L${pt(15, a + 9.5)}Z`;
}
star += "M11,0A11 11 0 1 0 -11,0A11 11 0 1 0 11,0Z";
let feathers = "";
for (let i = 0; i < 14; i++) {
  const a = (i * 360) / 14 + 360 / 28;
  for (const [r0, r1, w] of [[25, 50, 6.5], [31, 50, 3.4]]) feathers += `M${pt(r0, a - w)}L${pt(r1, a)}L${pt(r0, a + w)}`;
}

// ── Các vành hình học ──
let dots = "";
const tangentCircles = (r, n, rc) =>
  around(n, (a) => {
    const b = a + 360 / n;
    dots += dot(r, a);
    return place([["O", 0, 0, rc]], r, a) + `M${pt(r + rc * 0.8, a + 1.2)}L${pt(r - rc * 0.8, b - 1.2)}`;
  });
const ticks = (r1, r2, n) => around(n, (a) => `M${pt(r1, a, 0)}L${pt(r2, a, 0)}`);
const dotRow = (r, n) => {
  dots += around(n, (a) => dot(r, a));
  return "";
};
const zigzag = (r1, r2, n) => {
  let d = "";
  for (let i = 0; i <= n; i++) d += (i ? "L" : "M") + pt(i % 2 ? r2 : r1, (i * 360) / n, 0);
  return d;
};
// sóng chữ S nối liền, mỗi đầu sóng một vòng xoắn nhỏ
const sWave = (rIn, rOut, n) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a0 = (i * 360) / n;
    const a1 = ((i + 1) * 360) / n;
    const am = (a0 + a1) / 2;
    const [ra, rb] = i % 2 ? [rOut, rIn] : [rIn, rOut];
    d += `M${pt(ra, a0)}C${pt(ra, am)} ${pt(rb, am)} ${pt(rb, a1)}`;
    d += place([["O", 0, 0, 3.2]], i % 2 ? rOut + 6 : rIn - 6, a0);
  }
  return d;
};

const geo = [
  ring(66), ring(70),
  tangentCircles(79, 26, 6),
  ring(88), ticks(90, 97, 96), ring(99),
  ring(101), ring(152),
  ring(156), dotRow(160.5, 84), ring(165),
  ring(167), ring(214),
  ring(218), tangentCircles(226.5, 64, 5), ring(235),
  zigzag(238, 247, 120), ring(250),
  ring(252), ring(322),
  ring(326), tangentCircles(333, 84, 4.6), ring(340),
  ticks(342, 349, 170), ring(351),
  dotRow(356, 120), ring(361),
  zigzag(364, 373, 160), ring(376),
  ring(380), sWave(398, 418, 64), ring(436),
  ring(440), ticks(442, 450, 220), ring(452),
  tangentCircles(460, 100, 5.6), ring(468),
  ring(478), ring(484), ring(496),
].join("");

// ── Các dải tượng hình ──
let figFill = "";
let figLine = "";
const put = (g, r, a, s) => {
  figFill += place(g.fill, r, a, s);
  figLine += place(g.line, r, a, s);
};
for (let i = 0; i < 16; i++) put(i % 8 === 0 ? HOUSE : DANCER, 104, (i * 360) / 16, 1); // người lông chim + nhà sàn
for (let i = 0; i < 20; i++) put(i % 2 ? HERON : DEER, 170, (i * 360) / 20, 0.98); // hươu xen chim đứng
for (let i = 0; i < 16; i++) put(LAC, 289, (i * 360) / 16, 1); // chim Lạc bay
// mắt chim Lạc
for (let i = 0; i < 16; i++) dots += `M${place([["M", -24.5, -5]], 289, (i * 360) / 16).slice(1)}h0`;

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000">` +
  `<!-- Mặt trống đồng Đông Sơn, tự vẽ cho Đại Việt Họa Ký (scripts/ve-trong-dong.mjs). -->` +
  `<symbol id="mat-trong" viewBox="-500 -500 1000 1000">` +
  `<g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="${geo}"/>` +
  `<path d="${figFill}" fill="currentColor" fill-opacity=".62" stroke-width=".8"/>` +
  `<path d="${figLine}" stroke-width="1.4"/>` +
  `<path d="${dots}" stroke-width="3.2"/>` +
  `<path d="${feathers}" style="stroke:var(--drum-star,currentColor)"/>` +
  `<path d="${star}" style="fill:var(--drum-star,currentColor);stroke:var(--drum-star,currentColor)"/>` +
  `</g></symbol><use href="#mat-trong"/></svg>\n`;

const out = path.join(import.meta.dirname, "..", "public", "trong-dong.svg");
writeFileSync(out, svg);
console.log(`Đã ghi ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
