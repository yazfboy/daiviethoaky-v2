// Dựng nền "Bản đồ 4.000 năm" của trang chủ (Phase 11). Chạy một lần khi soạn, không chạy lúc build hay lúc xem:
//
//   node scripts/ban-do/dung-nen.mjs
//
// Nguồn (xem docs/ban-do/README.md):
//   - Natural Earth 1:10m (công vực): lớp quốc gia theo quan điểm Việt Nam (admin_0_countries_vnm), đảo nhỏ
//     (minor_islands), sông (rivers_lake_centerlines). Chỉ lấy hình; mọi tên và thuộc tính bị bỏ.
//   - Độ cao: AWS Terrain Tiles, định dạng terrarium, mức 6 (mỗi điểm ảnh ~2,4 km), chỉ để đặt nét núi.
// Dữ liệu tải về lưu ở .cache/ban-do/ (không đưa vào repo); chạy lại dùng bản đã lưu nên cho ra đúng file cũ.
// Kết quả:
//   src/lib/banDo/nen.json      nền đã chiếu phẳng, đơn vị km quanh tâm [106° Đ, 16° B]
//   public/ban-do/van-giay.webp vân giấy 256×256 lặp được, tự tạo từ nhiễu có seed cố định
//
// Cách làm:
//   1. Đất liền Việt Nam, đất nước bạn, đảo Hoàng Sa, Trường Sa tách từ lớp quan điểm Việt Nam; đường biên giới trên bộ
//      là các đoạn bờ của hình Việt Nam trùng đỉnh với hình nước bạn. Bãi Scarborough, đảo Đông Sa bị loại.
//   2. Quầng nước ven bờ và vệt giấy sẫm mép đất: tô đất lên lưới ô 2 km, tính khoảng cách tới bờ, vạch đường viền.
//   3. Núi: lấy mẫu độ cao trên cùng lưới, rải đỉnh núi (cao trước, thấp sau, giữ khoảng cách theo cỡ), hai mức chi tiết:
//      "xa" cho khung cả nước, "gần" cho khung miền Bắc và Bắc Trung Bộ. Hình nét núi sinh từ seed cố định.

import { contours } from "d3-contour";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const CACHE = path.join(ROOT, ".cache", "ban-do");
const OUT = path.join(ROOT, "src", "lib", "banDo", "nen.json");
const OUT_TEX = path.join(ROOT, "public", "ban-do", "van-giay.webp");
const NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";
const TERRAIN = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

/** Vùng dữ liệu [tây, nam, đông, bắc]. */
const RANGE = [95.0, 4.0, 121.0, 26.5];
/** Vùng vẽ: đủ rộng cho khung cả nước ở khung hình nằm ngang (lề hai bên là đất nước bạn và biển). */
const PAINT = [95.5, 4.5, 120.5, 26.0];
/** Hai quần đảo: mọi hình đất trong hai khung này vẽ như đảo của Việt Nam. */
const HS_BOX = [111.0, 15.5, 113.0, 17.3];
const TS_BOX = [111.5, 6.8, 116.6, 12.2];
/** Không vẽ: bãi Scarborough, đảo Đông Sa (ngoài phạm vi bản đồ). */
const SKIP = new Set(["SCR", "TWN"]);
const NEIGHBOR_BORDER = new Set(["CHN", "LAO", "KHM"]);
/** Sông chỉ lấy quanh Việt Nam. */
const RIVER_BOX = [98.5, 7.5, 112.5, 25.0];

const LON0 = 106;
const LAT0 = 16;
const KY = 111.32;
const KX = KY * Math.cos((LAT0 * Math.PI) / 180);
const proj = ([lon, lat]) => [(lon - LON0) * KX, (LAT0 - lat) * KY];

const CELL = 2; // km
const TERRAIN_Z = 6;

// ---------------------------------------------------------------- tải và đệm

async function cached(name, url) {
  const file = path.join(CACHE, name);
  if (existsSync(file)) return readFileSync(file);
  console.log("tải", url);
  const res = await fetch(url, { headers: { "User-Agent": "ban-do-builder/1.0" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, buf);
  return buf;
}
const geo = async (layer) => JSON.parse((await cached(`${layer}.geojson`, `${NE}/${layer}.geojson`)).toString("utf8"));

// ---------------------------------------------------------------- hình học

const inBox = ([x, y], [w, s, e, n]) => x >= w && x <= e && y >= s && y <= n;
const bboxOf = (r) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of r) {
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], y);
  }
  return b;
};
const boxInside = (b, box) => b[0] >= box[0] && b[2] <= box[2] && b[1] >= box[1] && b[3] <= box[3];
const outerRings = (g) =>
  g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map((p) => p[0]) : [];

/** Cắt vòng theo khung chữ nhật (Sutherland–Hodgman). */
function clipRing(ring, [w, s, e, n]) {
  const edges = [
    (p) => p[0] >= w,
    (p) => p[0] <= e,
    (p) => p[1] >= s,
    (p) => p[1] <= n,
  ];
  const cut = [
    (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])],
    (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])],
    (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s],
    (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n],
  ];
  let out = ring.slice(0, -1);
  for (let k = 0; k < 4 && out.length; k++) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length];
      const b = src[i];
      const ia = edges[k](a);
      const ib = edges[k](b);
      if (ib) {
        if (!ia) out.push(cut[k](a, b));
        out.push(b);
      } else if (ia) out.push(cut[k](a, b));
    }
  }
  return out.length >= 3 ? [...out, out[0]] : null;
}

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1e-9;
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (best > tol) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
/** Giản lược vòng kín: tách ở điểm xa điểm đầu nhất rồi giản lược hai nửa (đầu và cuối vòng trùng nhau). */
function simplifyRing(r, tol) {
  let m = 0;
  let best = -1;
  for (let i = 1; i < r.length; i++) {
    const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]);
    if (d > best) {
      best = d;
      m = i;
    }
  }
  return [...simplify(r.slice(0, m + 1), tol), ...simplify(r.slice(m), tol).slice(1)];
}
const areaOf = (r) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a / 2);
};
const n1 = (v) => {
  const s = (Math.round(v * 10) / 10).toFixed(1);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
};
const pathOf = (lines, closed) =>
  lines
    .filter((l) => l.length >= 2)
    .map((l) => {
      const pts = closed && l.length > 1 && l[0][0] === l.at(-1)[0] && l[0][1] === l.at(-1)[1] ? l.slice(0, -1) : l;
      return "M" + pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join(" ") + (closed ? "Z" : "");
    })
    .join("");

// Số ngẫu nhiên có seed (mulberry32) để chạy lại ra cùng kết quả.
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- lưới

const [pw, pn] = proj([PAINT[0], PAINT[3]]);
const [pe, ps] = proj([PAINT[2], PAINT[1]]);
const GX0 = pw;
const GY0 = pn;
const NX = Math.ceil((pe - pw) / CELL) + 1;
const NY = Math.ceil((ps - pn) / CELL) + 1;
const cellLonLat = (i, j) => [LON0 + (GX0 + i * CELL) / KX, LAT0 - (GY0 + j * CELL) / KY];

function fillRings(grid, rings, value) {
  for (const ring of rings) {
    const pts = ring.map((p) => [(p[0] - GX0) / CELL, (p[1] - GY0) / CELL]);
    const b = bboxOf(pts);
    for (let j = Math.max(0, Math.floor(b[1])); j <= Math.min(NY - 1, Math.ceil(b[3])); j++) {
      const xs = [];
      for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) {
        const [x1, y1] = pts[k];
        const [x2, y2] = pts[i];
        if (y1 <= j !== y2 <= j) xs.push(x1 + ((j - y1) * (x2 - x1)) / (y2 - y1));
      }
      xs.sort((a, c) => a - c);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let i = Math.max(0, Math.ceil(xs[k])); i <= Math.min(NX - 1, Math.floor(xs[k + 1])); i++) grid[j * NX + i] = value;
      }
    }
  }
}

/** Khoảng cách (ô) từ mỗi ô tới ô có giá trị 1 gần nhất, biến đổi chamfer 3–4 hai lượt. */
function distance(mask) {
  const INF = 1e9;
  const d = new Float32Array(NX * NY);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : INF;
  const at = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NY ? INF : d[j * NX + i]);
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      if (!d[k]) continue;
      d[k] = Math.min(d[k], at(i - 1, j) + 3, at(i, j - 1) + 3, at(i - 1, j - 1) + 4, at(i + 1, j - 1) + 4);
    }
  for (let j = NY - 1; j >= 0; j--)
    for (let i = NX - 1; i >= 0; i--) {
      const k = j * NX + i;
      if (!d[k]) continue;
      d[k] = Math.min(d[k], at(i + 1, j) + 3, at(i, j + 1) + 3, at(i + 1, j + 1) + 4, at(i - 1, j + 1) + 4);
    }
  for (let i = 0; i < d.length; i++) d[i] = (d[i] / 3) * CELL;
  return d;
}

function blur(src, radius) {
  let a = Float32Array.from(src);
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(a.length);
    for (let j = 0; j < NY; j++) {
      let acc = 0;
      for (let i = -radius; i <= radius; i++) acc += a[j * NX + Math.min(NX - 1, Math.max(0, i))];
      for (let i = 0; i < NX; i++) {
        b[j * NX + i] = acc / (2 * radius + 1);
        acc += a[j * NX + Math.min(NX - 1, i + radius + 1)] - a[j * NX + Math.max(0, i - radius)];
      }
    }
    const c = new Float32Array(a.length);
    for (let i = 0; i < NX; i++) {
      let acc = 0;
      for (let j = -radius; j <= radius; j++) acc += b[Math.min(NY - 1, Math.max(0, j)) * NX + i];
      for (let j = 0; j < NY; j++) {
        c[j * NX + i] = acc / (2 * radius + 1);
        acc += b[Math.min(NY - 1, j + radius + 1) * NX + i] - b[Math.max(0, j - radius) * NX + i];
      }
    }
    a = c;
  }
  return a;
}

/** Vạch vùng values ≥ t thành path; tọa độ lưới đổi sang km. */
function contourPath(values, t, tol, minArea) {
  const [mp] = contours().size([NX, NY]).thresholds([t])(Array.from(values));
  const rings = [];
  for (const poly of mp.coordinates)
    for (const r of poly) {
      const ring = simplifyRing(
        r.map(([x, y]) => [GX0 + (x - 0.5) * CELL, GY0 + (y - 0.5) * CELL]),
        tol,
      );
      if (ring.length >= 4 && areaOf(ring) >= minArea) rings.push(ring);
    }
  return pathOf(rings, true);
}

// ---------------------------------------------------------------- độ cao

function tileXY(lon, lat, z) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
}

async function elevationGrid(land) {
  const [x0, y0] = tileXY(PAINT[0], PAINT[3], TERRAIN_Z).map(Math.floor);
  const [x1, y1] = tileXY(PAINT[2], PAINT[1], TERRAIN_Z).map(Math.floor);
  const tiles = new Map();
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const png = await cached(`terrarium-${TERRAIN_Z}-${x}-${y}.png`, `${TERRAIN}/${TERRAIN_Z}/${x}/${y}.png`);
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      tiles.set(`${x}/${y}`, { data, w: info.width });
    }
  const elev = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      if (!land[k]) continue;
      const [tx, ty] = tileXY(...cellLonLat(i, j), TERRAIN_Z);
      const t = tiles.get(`${Math.floor(tx)}/${Math.floor(ty)}`);
      if (!t) continue;
      const px = Math.min(255, Math.floor((tx % 1) * 256));
      const py = Math.min(255, Math.floor((ty % 1) * 256));
      const o = (py * t.w + px) * 3;
      elev[k] = Math.max(0, t.data[o] * 256 + t.data[o + 1] + t.data[o + 2] / 256 - 32768);
    }
  return elev;
}

/** Rải đỉnh núi: ô cao trước; một đỉnh mới phải cách các đỉnh đã có ít nhất gap(cỡ). */
function scatterPeaks(elev, land, { box, minElev, size, gap, seed, vnMask, foreignMinElev }) {
  const rnd = rand(seed);
  const [bw, bn] = proj([box[0], box[3]]);
  const [be, bs] = proj([box[2], box[1]]);
  const cands = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      const e = elev[k];
      const need = vnMask[k] ? minElev : foreignMinElev;
      if (!land[k] || e < need) continue;
      const x = GX0 + i * CELL + (rnd() - 0.5) * CELL;
      const y = GY0 + j * CELL + (rnd() - 0.5) * CELL;
      if (x < bw || x > be || y < bn || y > bs) continue;
      cands.push({ x, y, e, p: e + rnd() * 350, vn: vnMask[k] });
    }
  cands.sort((a, b) => b.p - a.p);
  const cellSize = 40;
  const buckets = new Map();
  const out = [];
  for (const c of cands) {
    const w = size(c.e);
    const g = gap(w);
    const bx = Math.floor(c.x / cellSize);
    const by = Math.floor(c.y / cellSize);
    let ok = true;
    for (let dx = -1; dx <= 1 && ok; dx++)
      for (let dy = -1; dy <= 1 && ok; dy++)
        for (const q of buckets.get(`${bx + dx},${by + dy}`) ?? [])
          if (Math.hypot(q.x - c.x, (q.y - c.y) * 1.6) < Math.max(g, q.g)) {
            ok = false;
            break;
          }
    if (!ok) continue;
    const peak = { x: c.x, y: c.y, w, g, e: c.e, vn: c.vn, v: Math.floor(rnd() * GLYPHS) };
    out.push(peak);
    const key = `${bx},${by}`;
    buckets.set(key, [...(buckets.get(key) ?? []), peak]);
  }
  // Vẽ từ xa tới gần: đỉnh phía bắc (y nhỏ) trước để đỉnh phía nam che lên.
  out.sort((a, b) => a.y - b.y);
  return out.flatMap((p) => [
    Math.round(p.x),
    Math.round(p.y),
    Math.round(p.w),
    // chiều cao tương đối 42–72 (% bề ngang) theo độ cao, mã hình nét, 1 nếu trên đất Việt Nam
    Math.round(42 + Math.min(1, p.e / 2200) * 30),
    p.v,
    p.vn ? 1 : 0,
  ]);
}

// ---------------------------------------------------------------- hình nét núi

const GLYPHS = 8;
/**
 * Một hình nét núi trong hộp x ∈ [-1, 1], y ∈ [-1, 0] (chân núi ở y = 0): sống núi gồm 1–3 đỉnh, mỗi đỉnh có mặt
 * khuất (sườn phải, tô mực đậm hơn) và vài nét rìu bổ ngắn. Trả về các path: body (kín), shade (mặt khuất),
 * ridge (sống núi), cuts (nét sườn).
 */
function glyph(seed) {
  const r = rand(seed);
  const summits = 1 + Math.floor(r() * 3);
  const main = -0.2 + r() * 0.4;
  const tops = [{ x: main, y: -1 }];
  for (let k = 1; k < summits; k++) {
    const side = k % 2 ? -1 : 1;
    tops.push({ x: Math.max(-0.7, Math.min(0.7, main + side * (0.38 + r() * 0.25))), y: -(0.5 + r() * 0.3) });
  }
  tops.sort((a, b) => a.x - b.x);
  // Sống núi: từ chân trái lên từng đỉnh, xuống yên ngựa, rồi về chân phải. Sườn hơi lồi (đỉnh nhọn, chân xòe).
  const ridge = [[-1, 0]];
  const faces = [];
  let prev = { x: -1, y: 0 };
  tops.forEach((t, k) => {
    const up = 4;
    for (let s = 1; s <= up; s++) {
      const f = s / up;
      const g = 1 - (1 - f) ** 1.6;
      ridge.push([prev.x + (t.x - prev.x) * f, prev.y + (t.y - prev.y) * g + (s < up ? (r() - 0.5) * 0.06 : 0)]);
    }
    const next = tops[k + 1];
    const end = next ? { x: (t.x + next.x) / 2 + (r() - 0.5) * 0.06, y: Math.max(t.y, next.y) * (0.5 + r() * 0.15) } : { x: 1, y: 0 };
    const face = [[t.x, t.y]];
    const down = 4;
    for (let s = 1; s <= down; s++) {
      const f = s / down;
      const g = f ** 0.75;
      const p = [t.x + (end.x - t.x) * f, t.y + (end.y - t.y) * g + (s < down ? (r() - 0.5) * 0.06 : 0)];
      ridge.push(p);
      face.push(p);
    }
    // Mặt khuất: từ đỉnh theo sườn phải xuống, rồi men một đường cong bên trong về lại đỉnh.
    const inX = t.x + (end.x - t.x) * (0.18 + r() * 0.12);
    face.push([end.x - (end.x - t.x) * 0.1, Math.min(0, end.y * 0.2)], [inX, t.y * 0.35], [t.x + (inX - t.x) * 0.3, t.y * 0.75]);
    faces.push(face);
    prev = end;
  });
  const f2 = (v) => (Math.round(v * 100) / 100).toString();
  const line = (pts) => "M" + pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join(" ");
  const cuts = [];
  for (const t of tops) {
    const n = 1 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      const sx = t.x - 0.08 - r() * 0.14;
      const sy = t.y * (0.7 - r() * 0.15);
      const len = 0.18 + r() * 0.2;
      cuts.push([
        [sx, sy],
        [sx - len * 0.3, sy + len * 0.55],
        [sx - len * 0.42, Math.min(-0.04, sy + len)],
      ]);
    }
  }
  return {
    body: line(ridge) + "Z",
    shade: faces.map((f) => line(f) + "Z").join(""),
    ridge: line(ridge.slice(1, -1)),
    cuts: cuts.map(line).join(""),
  };
}

// ---------------------------------------------------------------- vân giấy

async function paperTexture() {
  const S = 256;
  const rnd = rand(1858);
  const octaves = [8, 16, 32, 64];
  const layers = octaves.map((n) => {
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return { n, g };
  });
  const smooth = (t) => t * t * (3 - 2 * t);
  const px = Buffer.alloc(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let v = 0;
      let amp = 0.5;
      let sum = 0;
      for (const { n, g } of layers) {
        const fx = (x / S) * n;
        const fy = (y / S) * n;
        const x0 = Math.floor(fx) % n;
        const y0 = Math.floor(fy) % n;
        const x1 = (x0 + 1) % n;
        const y1 = (y0 + 1) % n;
        const tx = smooth(fx % 1);
        const ty = smooth(fy % 1);
        const a = g[y0 * n + x0] + (g[y0 * n + x1] - g[y0 * n + x0]) * tx;
        const b = g[y1 * n + x0] + (g[y1 * n + x1] - g[y1 * n + x0]) * tx;
        v += (a + (b - a) * ty) * amp;
        sum += amp;
        amp *= 0.55;
      }
      // xơ giấy: vệt ngang mảnh
      const fiber = rnd() < 0.012 ? 0.18 : 0;
      px[y * S + x] = Math.max(0, Math.min(255, Math.round(255 * (v / sum - fiber))));
    }
  mkdirSync(path.dirname(OUT_TEX), { recursive: true });
  await sharp(px, { raw: { width: S, height: S, channels: 1 } })
    .webp({ quality: 70 })
    .toFile(OUT_TEX);
}

// ---------------------------------------------------------------- dựng

async function main() {
  const countries = await geo("ne_10m_admin_0_countries_vnm");
  const minor = await geo("ne_10m_minor_islands");
  const rivers = await geo("ne_10m_rivers_lake_centerlines");

  const vnRings = [];
  const islands = { hs: [], ts: [] };
  const neighborRings = [];
  const borderKeys = new Set();
  const key = ([x, y]) => `${x.toFixed(6)},${y.toFixed(6)}`;
  /** Đỉnh → các nước có đỉnh ấy: đỉnh chung của hai nước nằm trên biên giới trên bộ, còn lại là bờ biển. */
  const owners = new Map();
  const coastSrc = { vn: [], ban: [] };

  for (const f of countries.features) {
    const a3 = f.properties.ADM0_A3;
    if (SKIP.has(a3)) continue;
    for (const ring of outerRings(f.geometry)) {
      const b = bboxOf(ring);
      if (b[2] < RANGE[0] || b[0] > RANGE[2] || b[3] < RANGE[1] || b[1] > RANGE[3]) continue;
      for (const pt of ring) {
        const k = key(pt);
        const o = owners.get(k);
        if (o) o.add(a3);
        else owners.set(k, new Set([a3]));
      }
      if (a3 === "VNM") {
        if (boxInside(b, HS_BOX)) islands.hs.push(ring);
        else if (boxInside(b, TS_BOX)) islands.ts.push(ring);
        else {
          vnRings.push(ring);
          coastSrc.vn.push(ring);
        }
      } else {
        // Hình nước khác lọt vào khung hai quần đảo thì dừng: lớp nguồn không như đã kiểm.
        if (boxInside(b, HS_BOX) || boxInside(b, TS_BOX)) throw new Error(`${a3} có hình trong khung Hoàng Sa/Trường Sa`);
        if (NEIGHBOR_BORDER.has(a3)) for (const p of ring) borderKeys.add(key(p));
        const c = clipRing(ring, PAINT);
        if (c) neighborRings.push(c);
        coastSrc.ban.push(ring);
      }
    }
  }
  if (!islands.hs.length || !islands.ts.length) throw new Error("lớp quan điểm Việt Nam thiếu Hoàng Sa hoặc Trường Sa");
  for (const f of minor.features)
    for (const ring of outerRings(f.geometry)) {
      const b = bboxOf(ring);
      if (boxInside(b, HS_BOX)) islands.hs.push(ring);
      else if (boxInside(b, TS_BOX)) islands.ts.push(ring);
    }

  // Biên giới trên bộ: các đoạn liền nhau của hình Việt Nam có đỉnh trùng với hình Trung Quốc, Lào, Campuchia.
  const mainland = vnRings.reduce((a, r) => (r.length > a.length ? r : a));
  const borders = [];
  let run = [];
  for (const p of mainland) {
    if (borderKeys.has(key(p))) run.push(p);
    else {
      if (run.length > 2) borders.push(run);
      run = [];
    }
  }
  if (run.length > 2) borders.push(run);

  const P = (ring) => ring.map(proj);
  const vnProj = vnRings.map(P).map((r) => simplifyRing(r, 0.6)).filter((r) => r.length >= 4 && areaOf(r) > 2);
  const nbProj = neighborRings.map(P).map((r) => simplifyRing(r, 2.6)).filter((r) => r.length >= 4 && areaOf(r) > 12);
  const borderProj = borders.map(P).map((l) => simplify(l, 0.5));

  /** Nét bờ biển: các đoạn của vòng có đỉnh chỉ thuộc một nước, cắt theo vùng vẽ. */
  const coastLines = (rings, tol) => {
    const lines = [];
    for (const ring of rings) {
      const pts = ring.slice(0, -1);
      const isCoast = pts.map((pt) => owners.get(key(pt)).size === 1 && inBox(pt, PAINT));
      const start = isCoast.indexOf(false);
      const order = start < 0 ? [...pts.keys(), 0] : pts.map((_, i) => (i + start) % pts.length);
      let run = [];
      for (const i of order) {
        if (isCoast[i]) run.push(pts[i]);
        else {
          if (run.length > 1) lines.push(run);
          run = [];
        }
      }
      if (run.length > 1) lines.push(start < 0 ? [...run] : run);
    }
    return lines.map(P).map((l) => simplify(l, tol)).filter((l) => l.length > 1);
  };
  const coastVn = coastLines(coastSrc.vn, 0.6);
  const coastBan = coastLines(coastSrc.ban, 2.6);

  /** Đảo nhỏ: [x, y, bán kính] (km), tối thiểu 0,7 km để còn thấy; gộp các đảo cách nhau dưới 1,2 km. */
  const dots = (rings) => {
    const out = [];
    for (const r of rings) {
      const pr = P(r);
      const b = bboxOf(pr);
      const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const rad = Math.max(0.7, Math.sqrt(areaOf(pr) / Math.PI));
      if (out.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 1.2)) continue;
      out.push([+n1(c[0]), +n1(c[1]), +rad.toFixed(1)]);
    }
    return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  };

  // Sông: mọi dòng trong vùng vẽ, cắt theo vùng; độ đậm theo hạng (scalerank nhỏ là sông lớn).
  const riverOut = [];
  for (const f of rivers.features) {
    const sr = f.properties.scalerank ?? 9;
    if (sr > 8) continue;
    const lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const l of lines) {
      let seg = [];
      const flush = () => {
        if (seg.length >= 2) {
          const s = simplify(seg.map(proj), 1.6);
          if (s.length >= 2) riverOut.push({ d: pathOf([s], false), w: sr <= 4 ? 3 : sr <= 7 ? 2 : 1 });
        }
        seg = [];
      };
      for (const p of l) {
        if (inBox(p, RIVER_BOX)) seg.push(p);
        else flush();
      }
      flush();
    }
  }
  const riversByW = [3, 2, 1].map((w) => riverOut.filter((r) => r.w === w).map((r) => r.d).join(""));

  // Lưới: đất (mọi nước) và đất Việt Nam.
  const land = new Uint8Array(NX * NY);
  fillRings(land, [...vnProj, ...nbProj], 1);
  const vnMask = new Uint8Array(NX * NY);
  fillRings(vnMask, vnProj, 1);

  const seaDist = blur(distance(land), 2);
  const sea = new Uint8Array(land.length);
  for (let i = 0; i < land.length; i++) sea[i] = land[i] ? 0 : 1;
  const landDist = blur(distance(sea), 1);
  const neg = seaDist.map((v) => -v);
  const halo = [6, 16, 34].map((d, k) => contourPath(neg, -d, 3 + k * 1.5, 60 + k * 80));
  const shore = [3, 10].map((d, k) => contourPath(landDist, d, 3 + k * 1.5, 40));

  const elev = await elevationGrid(land);
  const peaksFar = scatterPeaks(elev, land, {
    box: [97.0, 7.8, 114.0, 25.6],
    minElev: 650,
    foreignMinElev: 1050,
    size: (e) => Math.max(88, Math.min(150, 62 + e / 24)),
    gap: (w) => w * 0.62,
    seed: 4000,
    vnMask,
  });
  const peaksNear = scatterPeaks(elev, land, {
    box: [102.0, 15.8, 108.4, 23.5],
    minElev: 380,
    foreignMinElev: 850,
    size: (e) => Math.max(20, Math.min(42, 14 + e / 60)),
    gap: (w) => w * 0.62,
    seed: 938,
    vnMask,
  });

  const out = {
    note: "Nền bản đồ 4.000 năm, dựng bởi scripts/ban-do/dung-nen.mjs. Dữ liệu: Natural Earth (công vực); độ cao: AWS Terrain Tiles.",
    proj: { lon0: LON0, lat0: LAT0, kx: +KX.toFixed(4), ky: KY },
    bounds: [...proj([RANGE[0], RANGE[3]]).map((v) => +n1(v)), ...proj([RANGE[2], RANGE[1]]).map((v) => +n1(v))],
    vn: pathOf(vnProj, true),
    ban: pathOf(nbProj, true),
    bienGioi: pathOf(borderProj, false),
    boVn: pathOf(coastVn, false),
    boBan: pathOf(coastBan, false),
    hoangSa: dots(islands.hs),
    truongSa: dots(islands.ts),
    song: riversByW,
    quangNuoc: halo,
    mepDat: shore,
    nuiXa: peaksFar,
    nuiGan: peaksNear,
    nui: Array.from({ length: GLYPHS }, (_, k) => glyph(1000 + k * 77)),
  };
  mkdirSync(path.dirname(OUT), { recursive: true });
  const json = JSON.stringify(out);
  writeFileSync(OUT, json + "\n");
  await paperTexture();
  const { gzipSync } = await import("node:zlib");
  console.log(
    `nen.json ${(json.length / 1024).toFixed(1)} KB (gzip ${(gzipSync(json).length / 1024).toFixed(1)} KB), sha1 ${createHash("sha1").update(json).digest("hex").slice(0, 10)}`,
  );
  console.log(
    `vn ${vnProj.length} vòng · nước bạn ${nbProj.length} · biên giới ${borderProj.length} đoạn · HS ${out.hoangSa.length} · TS ${out.truongSa.length} · núi xa ${peaksFar.length / 6} · núi gần ${peaksNear.length / 6}`,
  );
  for (const [k, v] of Object.entries(out)) console.log(" ", k, (JSON.stringify(v).length / 1024).toFixed(1), "KB");
}

await main();
