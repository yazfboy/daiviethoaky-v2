// Dựng nền bản đồ sa bàn từ dữ liệu địa lý mở. Chạy một lần khi soạn trận (không chạy lúc build hay lúc xem):
//
//   node scripts/sa-ban/dung-nen.mjs bach-dang          (hoặc không ghi tên để dựng mọi nền)
//
// Nguồn: OpenStreetMap qua Overpass API (ODbL 1.0) · SRTM 1″ của NASA/USGS (công vực) qua AWS Terrain Tiles (skadi).
// Dữ liệu tải về lưu ở .cache/sa-ban/ (không đưa vào repo); chạy lại dùng bản đã lưu nên cho ra đúng file cũ.
// Kết quả: src/lib/saBan/nen/<nền>.json, đã chiếu phẳng quanh tâm khung, đơn vị 100 m:
//   water   mặt nước ngày nay (biển, sông rộng, hồ lớn), một chuỗi path đóng
//   flats   bãi triều, rừng ngập mặn
//   rivers  sông hẹp vẽ bằng nét
//   relief  các dải độ cao (vùng cao hơn mỗi mức), vẽ thành lớp mực loang
//   peaks   đỉnh núi nổi bật [x, y, độ cao m], vẽ thành nét núi
// Không lấy đường sá, đường sắt, làng xóm, ranh giới hành chính hay tên gọi: tên trên sa bàn do người soạn trận ghi tay.
//
// Cách làm: chia khung thành lưới ô ~60 m. Đường bờ biển OSM chặn lưới; vùng nối liền bên phải hướng vẽ đường bờ
// (quy ước OSM: đất bên trái, biển bên phải) là biển. Cộng mặt nước sông, hồ; làm mịn rồi vạch đường viền (d3-contour).
// Đường viền được giản lược (Douglas–Peucker) và rung nhẹ theo seed cố định cho giống nét vẽ tay.

import { contours } from "d3-contour";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const CACHE = path.join(ROOT, ".cache", "sa-ban");
const OUT_DIR = path.join(ROOT, "src", "lib", "saBan", "nen");
const UA = "sa-ban-map-builder/1.0";
/** Máy chủ Overpass công cộng; máy chủ chính quá tải thì thử máy chủ khác, chờ lâu dần giữa các lần. */
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const SKADI = "https://elevation-tiles-prod.s3.amazonaws.com/skadi";

/**
 * Khung [tây, nam, đông, bắc] (độ) và tham số dựng của từng nền. Tham số tùy chọn:
 *   shapes      vùng đất liền có tên, lấy hình theo điểm mồi
 *   thinRivers  nối các đoạn sông OSM thành dòng liền, vẽ nét ở chỗ sông hẹp quá không hiện thành mặt nước
 *   reliefTol, reliefMinAreaU   độ giản lược nét núi và cỡ vùng núi nhỏ nhất (mặc định 1,4 và 30 đơn vị)
 *   detail      các khung cần địa hình kỹ hơn: { box, tol, minAreaU }; khung đứng trước được ưu tiên
 *   farBlur     bán kính làm mịn (ô địa hình) cho núi ngoài các khung detail, để khung nhìn rộng không lấm tấm
 *   rocks       hòn núi đá nhỏ đứng riêng [kinh độ, vĩ độ]: lấy chân núi từ SRTM gốc, vì lưới địa hình làm mất
 *   maxPeaks    số đỉnh núi tối đa (mặc định 24)
 *   near        nền rộng hàng trăm km: chỉ khung này vẽ mặt nước kỹ, ngoài ra vẽ thưa, bỏ đảo và hồ nhỏ. Nền kiểu này
 *               chỉ lấy sông trong danh sách `rivers` và hồ trong danh sách `lakes` (theo tên OSM), vì phần lớn hồ và
 *               kênh ngày nay là hồ, kênh đào sau này
 *   peakGapU, peakU   khoảng cách tối thiểu giữa hai đỉnh và nửa bề rộng nét núi (đơn vị bản đồ, mặc định 40 và 4,5)
 */
const BASES = {
  "bach-dang": {
    note: "Cửa sông Bạch Đằng và vùng quanh, dùng chung cho trận 938 và 1288",
    bbox: [106.38, 20.66, 107.12, 21.22],
    cellM: 60,
    reliefCellM: 150,
    relief: [25, 80, 180, 350, 600],
    minLakeKm2: 0.25,
    seed: 938,
    // Vùng đất liền chứa điểm mồi [kinh độ, vĩ độ]: lấy hình để trận vẽ lớp "thời ấy" (vd đảo Hà Nam, quai đê từ năm 1434).
    shapes: { "dao-ha-nam": [106.81, 20.9] },
  },
  "chi-lang": {
    note: "Đường từ Pha Lũy qua ải Chi Lăng xuống Xương Giang, dùng cho trận 1427",
    bbox: [106.05, 21.18, 107.1, 22.02],
    cellM: 40,
    reliefCellM: 90,
    relief: [60, 150, 320, 500, 780],
    minLakeKm2: Infinity, // hồ lớn trong khung đều là hồ chứa đắp sau năm 1960 (Cấm Sơn, Khuôn Thần…)
    seed: 1427,
    thinRivers: true,
    // Vùng núi xa chỉ hiện ở khung nhìn rộng nên vẽ thưa; lòng ải Chi Lăng và vùng Cần Trạm – Xương Giang vẽ kỹ.
    reliefTol: 2,
    reliefMinAreaU: 90,
    farBlur: 5,
    detail: [
      { box: [106.48, 21.55, 106.6, 21.665], tol: 0.45, minAreaU: 1.2 },
      { box: [106.13, 21.24, 106.48, 21.55], tol: 1.2, minAreaU: 20 },
    ],
    // Núi đá đứng riêng trong lòng ải Chi Lăng, từ bắc xuống nam: Quỷ Môn quan, hai hòn giữa ải, hòn cực nam lấy làm
    // núi Mã Yên (docs/sa-ban/chi-lang-xuong-giang-1427.md).
    rocks: [[106.5464, 21.62], [106.5403, 21.6106], [106.5264, 21.5989], [106.5235, 21.5875]],
    maxPeaks: 70,
  },
  "bac-ha": {
    note: "Bắc Hà từ Tam Điệp tới Thăng Long và Lục Đầu, dùng cho trận 1789; vùng Thăng Long – Phú Xuyên vẽ kỹ",
    bbox: [104.6, 19.75, 107.5, 21.5],
    cellM: 50,
    reliefCellM: 300,
    relief: [50, 150, 350, 700, 1100],
    minLakeKm2: 0,
    seed: 1789,
    thinRivers: true,
    near: [105.62, 20.68, 106.04, 21.13],
    rivers: [
      "Sông Hồng", "Sông Đáy", "Sông Đà", "Sông Lô", "Sông Mã", "Sông Cầu", "Sông Thương", "Sông Lục Nam", "Sông Thái Bình",
      "Sông Đuống", "Sông Luộc", "Sông Trà Lý", "Sông Kinh Thầy", "Sông Ninh Cơ", "Sông Nam Định", "Sông Văn Úc",
      "Sông Hoàng Long", "Sông Bôi", "Sông Kinh Môn", "Sông Cấm", "Sông Đá Bạc", "Sông Bạch Đằng", "Sông Cà Lồ",
      "Sông Nhuệ", "Sông Tô Lịch", "Sông Kim Ngưu",
    ],
    lakes: ["Hồ Tây", "Hồ Trúc Bạch", "Hồ Hoàn Kiếm", "Hồ Linh Đàm"],
    reliefTol: 6,
    reliefMinAreaU: 700,
    maxPeaks: 46,
    peakGapU: 120,
    peakU: 24,
  },
};

const UNIT_M = 100; // 1 đơn vị bản đồ = 100 m

// ───────────── Tải dữ liệu (có bộ nhớ đệm) ─────────────

async function cached(name, fetcher) {
  mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, name);
  if (existsSync(file)) return readFileSync(file);
  const buf = await fetcher();
  writeFileSync(file, buf);
  return buf;
}

async function overpass(base) {
  const [w, s, e, n] = base.bbox;
  const b = `${s},${w},${n},${e}`;
  const named = (names) => `["name"~"^(${names.join("|")})$"]`;
  const q = base.near
    ? `[out:json][timeout:180];
(
  way["natural"="coastline"](${b});
  way["natural"="water"]["water"="river"](${b});
  relation["natural"="water"]["water"="river"](${b});
  way["waterway"="riverbank"](${b});
  relation["waterway"="riverbank"](${b});
  way["waterway"="river"]${named(base.rivers)}(${b});
  way["natural"="water"]${named(base.lakes)}(${b});
  relation["natural"="water"]${named(base.lakes)}(${b});
);
out geom;`
    : `[out:json][timeout:180];
(
  way["natural"="coastline"](${b});
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["waterway"="riverbank"](${b});
  relation["waterway"="riverbank"](${b});
  way["waterway"="river"](${b});
  way["natural"="wetland"]["wetland"~"^(mangrove|tidalflat|saltmarsh)$"](${b});
  relation["natural"="wetland"]["wetland"~"^(mangrove|tidalflat|saltmarsh)$"](${b});
);
out geom;`;
  const key = createHash("sha1").update(q).digest("hex").slice(0, 10);
  const buf = await cached(`osm-${key}.json`, async () => {
    let wait = 8_000;
    for (let attempt = 0; attempt < 6; attempt++) {
      const url = OVERPASS[attempt % OVERPASS.length];
      console.log(`  tải OSM qua ${new URL(url).host}…`);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(q),
          signal: AbortSignal.timeout(240_000),
        });
        const buf = Buffer.from(await res.arrayBuffer());
        // Overpass báo quá tải hoặc hết giờ bằng HTTP 429/504, bằng trang XML, hoặc bằng JSON có "remark" ở đầu hay cuối.
        const ends = buf.subarray(0, 4000).toString("utf8") + buf.subarray(-4000).toString("utf8");
        if (res.ok && buf[0] === 0x7b && !/"remark":\s*"runtime error/.test(ends)) return buf;
        console.log(`    HTTP ${res.status}, thử lại sau ${wait / 1000} s`);
      } catch (err) {
        console.log(`    lỗi mạng (${err.message}), thử lại sau ${wait / 1000} s`);
      }
      await new Promise((r) => setTimeout(r, wait));
      wait *= 2;
    }
    throw new Error("Overpass quá tải, chạy lại sau.");
  });
  return JSON.parse(buf.toString("utf8"));
}

async function hgtTile(lat, lon) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  const name = `${ns}${String(Math.abs(lat)).padStart(2, "0")}${ew}${String(Math.abs(lon)).padStart(3, "0")}`;
  const gz = await cached(`${name}.hgt.gz`, async () => {
    console.log(`  tải SRTM ${name}…`);
    const res = await fetch(`${SKADI}/${name.slice(0, 3)}/${name}.hgt.gz`, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`SRTM ${name} HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  });
  const raw = gunzipSync(gz);
  const size = Math.round(Math.sqrt(raw.length / 2));
  return { lat, lon, size, raw };
}

// ───────────── Lưới và chiếu phẳng ─────────────

function makeFrame(base, cellM) {
  const [w, s, e, n] = base.bbox;
  const lat0 = (s + n) / 2;
  const mPerLon = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const mPerLat = 110_574;
  const widthM = (e - w) * mPerLon;
  const heightM = (n - s) * mPerLat;
  const nx = Math.ceil(widthM / cellM);
  const ny = Math.ceil(heightM / cellM);
  return {
    w, s, e, n, nx, ny, mPerLon, mPerLat,
    widthU: widthM / UNIT_M,
    heightU: heightM / UNIT_M,
    /** độ → ô lưới (số thực) */
    toGrid: (lon, lat) => [((lon - w) / (e - w)) * nx, ((n - lat) / (n - s)) * ny],
    /** ô lưới → đơn vị bản đồ */
    gridToU: (gx, gy) => [(gx / nx) * (widthM / UNIT_M), (gy / ny) * (heightM / UNIT_M)],
    /** tâm ô → độ */
    cellLonLat: (i, j) => [w + ((i + 0.5) / nx) * (e - w), n - ((j + 0.5) / ny) * (n - s)],
  };
}

/** Vẽ đoạn thẳng lên lưới (Bresenham, nối theo 8 hướng, nên phép loang 4 hướng không lọt qua). */
function drawLine(grid, nx, ny, x0, y0, x1, y1, value) {
  x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 1e6; guard++) {
    if (x0 >= 0 && y0 >= 0 && x0 < nx && y0 < ny) grid[y0 * nx + x0] = value;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Tô vùng trong các vòng (chẵn–lẻ, nên lỗ của đa giác bị bỏ trống) theo từng hàng tâm ô. */
function fillRings(grid, nx, ny, rings, value) {
  const edges = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a, b] : [b, a]);
  }
  if (!edges.length) return;
  let ymin = Infinity, ymax = -Infinity;
  for (const [a, b] of edges) { ymin = Math.min(ymin, a[1]); ymax = Math.max(ymax, b[1]); }
  const j0 = Math.max(0, Math.floor(ymin)), j1 = Math.min(ny - 1, Math.ceil(ymax));
  for (let j = j0; j <= j1; j++) {
    const yc = j + 0.5;
    const xs = [];
    for (const [a, b] of edges) {
      if (yc < a[1] || yc >= b[1]) continue;
      xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(xs[k] - 0.5)), i1 = Math.min(nx - 1, Math.floor(xs[k + 1] - 0.5));
      for (let i = i0; i <= i1; i++) grid[j * nx + i] = value;
    }
  }
}

/** Làm mịn bằng lọc hộp tách theo hai chiều, lặp `passes` lần (gần với lọc Gauss). */
function blur(src, nx, ny, radius, passes = 2) {
  let a = Float32Array.from(src);
  let b = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < ny; j++) {
      let acc = 0;
      for (let i = -radius; i <= radius; i++) acc += a[j * nx + Math.min(nx - 1, Math.max(0, i))];
      for (let i = 0; i < nx; i++) {
        b[j * nx + i] = acc / (2 * radius + 1);
        acc += a[j * nx + Math.min(nx - 1, i + radius + 1)] - a[j * nx + Math.max(0, i - radius)];
      }
    }
    for (let i = 0; i < nx; i++) {
      let acc = 0;
      for (let j = -radius; j <= radius; j++) acc += b[Math.min(ny - 1, Math.max(0, j)) * nx + i];
      for (let j = 0; j < ny; j++) {
        a[j * nx + i] = acc / (2 * radius + 1);
        acc += b[Math.min(ny - 1, j + radius + 1) * nx + i] - b[Math.max(0, j - radius) * nx + i];
      }
    }
  }
  return a;
}

// ───────────── Đọc hình học OSM ─────────────

const ll = (g) => g.map((p) => [p.lon, p.lat]);

/** Nối các đoạn đường (cùng vai trò) thành vòng khép kín theo đầu mút. */
function joinRings(lines) {
  const rings = [];
  const pool = lines.filter((l) => l.length >= 2).map((l) => [...l]);
  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;
  while (pool.length) {
    let cur = pool.pop();
    let grew = true;
    while (!same(cur[0], cur[cur.length - 1]) && grew) {
      grew = false;
      for (let k = 0; k < pool.length; k++) {
        const l = pool[k];
        const end = cur[cur.length - 1];
        if (same(end, l[0])) cur = cur.concat(l.slice(1));
        else if (same(end, l[l.length - 1])) cur = cur.concat([...l].reverse().slice(1));
        else continue;
        pool.splice(k, 1);
        grew = true;
        break;
      }
    }
    if (same(cur[0], cur[cur.length - 1]) && cur.length >= 4) rings.push(cur);
  }
  return rings;
}

/** Đa giác (danh sách vòng, độ) của một phần tử OSM: way khép kín hoặc relation multipolygon. */
function polygonsOf(el) {
  if (el.type === "way") {
    const g = el.geometry ? ll(el.geometry) : [];
    return g.length >= 4 && g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1] ? [g] : [];
  }
  if (el.type === "relation") {
    const parts = (el.members ?? []).filter((m) => m.type === "way" && m.geometry).map((m) => ll(m.geometry));
    return joinRings(parts); // chẵn–lẻ nên vòng ngoài và vòng trong dùng chung một cách tô
  }
  return [];
}

/** Nối các đoạn sông chung đầu mút thành dòng dài (mỗi chỗ rẽ nhánh nối hai đoạn gặp trước). */
function joinLines(ways) {
  const key = (p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
  const pool = new Map(ways.map((w) => [w.id, w]));
  const out = [];
  for (const start of ways) {
    if (!pool.delete(start.id)) continue;
    let pts = start.pts;
    for (let grew = true; grew; ) {
      grew = false;
      for (const [id, w] of pool) {
        const a = key(w.pts[0]), b = key(w.pts[w.pts.length - 1]);
        const head = key(pts[0]), tail = key(pts[pts.length - 1]);
        if (a === tail) pts = pts.concat(w.pts.slice(1));
        else if (b === head) pts = w.pts.concat(pts.slice(1));
        else if (b === tail) pts = pts.concat([...w.pts].reverse().slice(1));
        else if (a === head) pts = [...w.pts].reverse().concat(pts.slice(1));
        else continue;
        pool.delete(id);
        grew = true;
        break;
      }
    }
    out.push({ id: start.id, pts });
  }
  return out;
}

function ringAreaKm2(r, f) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
    a += (x1 * f.mPerLon) * (y2 * f.mPerLat) - (x2 * f.mPerLon) * (y1 * f.mPerLat);
  }
  return Math.abs(a) / 2 / 1e6;
}

const SKIP_WATER = /^(pond|fishpond|wastewater|reflecting_pool|basin|swimming_pool|moat|salt_pool|reservoir_covered)$/;

// ───────────── Hình học đầu ra ─────────────

function rand(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nhiễu một chiều mượt theo độ dài nét (giá trị ngẫu nhiên ở mốc nguyên, nội suy cosin). */
function noise1(seed) {
  const r = rand(seed);
  const table = Array.from({ length: 4096 }, () => r() * 2 - 1);
  return (t) => {
    const i = Math.floor(t), f = t - i;
    const a = table[((i % 4096) + 4096) % 4096], b = table[(((i + 1) % 4096) + 4096) % 4096];
    const u = (1 - Math.cos(f * Math.PI)) / 2;
    return a * (1 - u) + b * u;
  };
}

/** Giản lược Douglas–Peucker; dung sai là một số, hoặc một hàm theo điểm (vùng cần kỹ thì nhỏ hơn). */
function simplify(pts, tol) {
  if (pts.length <= 3) return pts;
  if (typeof tol === "function") return simplifyLocal(pts, tol);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let best = -1, bestD = t2;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d;
      if (len2 === 0) d = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d > bestD) { bestD = d; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function simplifyLocal(pts, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let best = -1, bestR = 1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      const r = Math.hypot(px - ax - t * dx, py - ay - t * dy) / tol(px, py);
      if (r > bestR) { bestR = r; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Chia nhỏ đoạn dài rồi đẩy lệch theo pháp tuyến một khoảng nhiễu mượt: nét run nhẹ như vẽ bút lông. */
function wobble(pts, closed, amp, wave, nz, offset) {
  if (amp <= 0) return pts;
  const dense = [];
  const n = pts.length;
  for (let i = 0; i < n - (closed ? 0 : 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / (wave / 3)));
    for (let k = 0; k < steps; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
  }
  if (!closed) dense.push(pts[n - 1]);
  let s = 0;
  return dense.map((p, i) => {
    const prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)];
    if (i > 0) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    let tx = next[0] - prev[0], ty = next[1] - prev[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const d = amp * nz(offset + s / wave);
    return [p[0] - ty * d, p[1] + tx * d];
  });
}

function ringAreaU(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

const num = (v) => {
  const s = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
  return s.replace(/^(-?)0\./, "$1.");
};

/** Chuỗi path SVG gọn: điểm đầu tuyệt đối, các điểm sau tương đối, làm tròn 0,1 đơn vị (10 m). */
function toPath(lines, closed) {
  let out = "";
  for (const pts of lines) {
    if (pts.length < 2) continue;
    let cx = Math.round(pts[0][0] * 10) / 10, cy = Math.round(pts[0][1] * 10) / 10;
    out += `M${num(cx)} ${num(cy)}`;
    let started = false;
    for (let i = 1; i < pts.length; i++) {
      const x = Math.round(pts[i][0] * 10) / 10, y = Math.round(pts[i][1] * 10) / 10;
      const dx = Math.round((x - cx) * 10) / 10, dy = Math.round((y - cy) * 10) / 10;
      if (dx === 0 && dy === 0) continue;
      const sx = num(dx), sy = num(dy);
      out += (started ? (sx.startsWith("-") ? "" : " ") : "l") + sx + (sy.startsWith("-") ? "" : " ") + sy;
      started = true;
      cx = x; cy = y;
    }
    if (closed) out += "z";
  }
  return out;
}

/** Đường viền vùng (giá trị ≥ ngưỡng) của trường số trên lưới → các vòng ở đơn vị bản đồ, đã lọc vùng nhỏ. */
function contourRings(values, nx, ny, threshold, f, { tol, fine, minAreaU, amp, wave, nz }) {
  const minArea = typeof minAreaU === "function" ? minAreaU : () => minAreaU;
  const tolFine = fine ?? (typeof tol === "function" ? (x, y) => tol(x, y) * 0.25 : tol * 0.25);
  const [mp] = contours().size([nx, ny]).thresholds([threshold])(values);
  const rings = [];
  let k = 0;
  for (const poly of mp.coordinates) {
    for (const ring of poly) {
      const pts = ring.map(([gx, gy]) => f.gridToU(gx, gy));
      if (Math.abs(ringAreaU(pts)) < minArea(pts[0][0], pts[0][1])) continue;
      const simple = simplify(pts.slice(0, -1), tol);
      if (simple.length < 3) continue;
      rings.push(simplify(wobble(simple, true, amp, wave, nz, (k += 97)), tolFine));
    }
  }
  return rings;
}

// ───────────── Dựng một nền ─────────────

async function build(id) {
  const base = BASES[id];
  if (!base) throw new Error(`Không có nền "${id}". Có: ${Object.keys(BASES).join(", ")}`);
  console.log(`Nền ${id}: ${base.note}`);
  const f = makeFrame(base, base.cellM);
  const { nx, ny } = f;
  const N = nx * ny;
  const nz = noise1(base.seed);

  const osm = await overpass(base);
  const els = osm.elements ?? [];
  console.log(`  ${els.length} phần tử OSM · lưới ${nx}×${ny} ô ${base.cellM} m`);

  // 1. Đường bờ biển chặn lưới (giá trị 1); ghi các điểm hai bên để biết bên nào là biển.
  const BAR = 1;
  const grid = new Uint8Array(N);
  const coast = els.filter((e) => e.type === "way" && e.tags?.natural === "coastline" && e.geometry);
  const probes = [];
  for (const way of coast) {
    const g = way.geometry.map((p) => f.toGrid(p.lon, p.lat));
    for (let i = 0; i + 1 < g.length; i++) {
      const [x0, y0] = g[i], [x1, y1] = g[i + 1];
      drawLine(grid, nx, ny, x0, y0, x1, y1, BAR);
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
      if (len < 0.5) continue;
      // Pháp tuyến bên phải hướng vẽ, ở toạ độ lưới (trục y hướng xuống): (−dy, dx). OSM: biển bên phải.
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = -dy / len, ry = dx / len;
      probes.push([mx + rx * 1.6, my + ry * 1.6, +1], [mx - rx * 1.6, my - ry * 1.6, -1]);
    }
  }

  // 2. Gắn nhãn các vùng nối liền (4 hướng) không bị bờ chặn; vùng nào nhận nhiều điểm "bên phải" hơn là biển.
  const label = new Int32Array(N).fill(-1);
  const votes = [];
  const queue = new Int32Array(N);
  let comps = 0;
  for (let start = 0; start < N; start++) {
    if (grid[start] === BAR || label[start] >= 0) continue;
    let head = 0, tail = 0;
    queue[tail++] = start;
    label[start] = comps;
    while (head < tail) {
      const c = queue[head++];
      const i = c % nx, j = (c - i) / nx;
      if (i > 0 && grid[c - 1] !== BAR && label[c - 1] < 0) { label[c - 1] = comps; queue[tail++] = c - 1; }
      if (i < nx - 1 && grid[c + 1] !== BAR && label[c + 1] < 0) { label[c + 1] = comps; queue[tail++] = c + 1; }
      if (j > 0 && grid[c - nx] !== BAR && label[c - nx] < 0) { label[c - nx] = comps; queue[tail++] = c - nx; }
      if (j < ny - 1 && grid[c + nx] !== BAR && label[c + nx] < 0) { label[c + nx] = comps; queue[tail++] = c + nx; }
    }
    votes.push(0);
    comps++;
  }
  for (const [x, y, v] of probes) {
    const i = Math.floor(x), j = Math.floor(y);
    if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
    const l = label[j * nx + i];
    if (l >= 0) votes[l] += v;
  }
  const water = new Float32Array(N);
  for (let c = 0; c < N; c++) if (label[c] >= 0 && votes[label[c]] > 0) water[c] = 1;
  // Ô nằm trên chính đường bờ: tính là nước nếu kề biển (đường bờ không thành dải đất mảnh).
  for (let c = 0; c < N; c++) {
    if (grid[c] !== BAR) continue;
    const i = c % nx;
    if ((i > 0 && water[c - 1]) || (i < nx - 1 && water[c + 1]) || water[c - nx] || water[c + nx]) water[c] = 1;
  }

  // 3. Cộng mặt nước sông rộng, hồ lớn (bỏ ao, đầm nuôi trồng, bể…); bãi triều riêng một lớp.
  const waterMask = new Uint8Array(N);
  const flatsMask = new Uint8Array(N);
  let lakes = 0, rivAreas = 0, flatsN = 0;
  for (const el of els) {
    const t = el.tags ?? {};
    const isWater = t.natural === "water" || t.waterway === "riverbank";
    const isFlat = t.natural === "wetland";
    if (!isWater && !isFlat) continue;
    if (isWater && SKIP_WATER.test(t.water ?? "")) continue;
    const rings = polygonsOf(el);
    if (!rings.length) continue;
    const riverish = t.waterway === "riverbank" || /^(river|canal|oxbow|stream|tidal_channel|lagoon)$/.test(t.water ?? "");
    if (isWater && !riverish) {
      const area = rings.reduce((a, r) => a + ringAreaKm2(r, f), 0);
      if (area < base.minLakeKm2) continue;
      lakes++;
    } else if (isWater) rivAreas++;
    else flatsN++;
    fillRings(isWater ? waterMask : flatsMask, nx, ny, rings.map((r) => r.map(([lon, lat]) => f.toGrid(lon, lat))), 1);
  }
  for (let c = 0; c < N; c++) if (waterMask[c]) water[c] = 1;
  for (let c = 0; c < N; c++) if (water[c]) flatsMask[c] = 0;
  console.log(`  biển: ${votes.filter((v) => v > 0).length} vùng · sông rộng ${rivAreas} · hồ lớn ${lakes} · bãi triều ${flatsN}`);

  // Nền rộng (near): trong khung near kỹ hơn nền thường (sa bàn phóng tới cỡ một làng), ngoài khung thưa hơn. `pick` chọn theo điểm.
  const [nx0, ny0] = base.near ? f.gridToU(...f.toGrid(base.near[0], base.near[3])) : [];
  const [nx1, ny1] = base.near ? f.gridToU(...f.toGrid(base.near[2], base.near[1])) : [];
  const pick = (close, far) => (base.near ? (x, y) => (x >= nx0 && x <= nx1 && y >= ny0 && y <= ny1 ? close : far) : close);
  const waterRings = contourRings(blur(water, nx, ny, 1), nx, ny, 0.5, f, {
    tol: base.near ? pick(0.18, 1.3) : 0.45, fine: pick(base.near ? 0.07 : 0.45 * 0.25, 1.1), minAreaU: base.near ? pick(5, 300) : 10,
    amp: base.near ? 0.2 : 0.35, wave: 5, nz,
  });
  const flatRings = contourRings(blur(flatsMask, nx, ny, 1), nx, ny, 0.5, f, {
    tol: 0.6, minAreaU: 8, amp: 0.3, wave: 5, nz,
  });

  // 3b. Hình các vùng đất liền có tên (đảo, bãi) theo điểm mồi: loang trên các ô không phải nước.
  const shapes = {};
  for (const [name, [lon, lat]] of Object.entries(base.shapes ?? {})) {
    const [gx, gy] = f.toGrid(lon, lat);
    const start = Math.floor(gy) * nx + Math.floor(gx);
    if (water[start]) throw new Error(`điểm mồi ${name} nằm trên mặt nước`);
    const mask = new Uint8Array(N);
    const queue = new Int32Array(N);
    let head = 0, tail = 0;
    mask[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const c = queue[head++];
      const i = c % nx, j = (c - i) / nx;
      for (const d of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, j > 0 ? c - nx : -1, j < ny - 1 ? c + nx : -1]) {
        if (d >= 0 && !mask[d] && !water[d]) { mask[d] = 1; queue[tail++] = d; }
      }
    }
    const km2 = (tail * base.cellM * base.cellM) / 1e6;
    // Loang ra quá rộng nghĩa là vùng không khép kín (dính vào đất liền lớn): bỏ, không ghi hình sai.
    if (km2 > 400) throw new Error(`vùng ${name} không khép kín (${km2.toFixed(0)} km²)`);
    const rings = contourRings(blur(mask, nx, ny, 1), nx, ny, 0.5, f, { tol: 0.6, minAreaU: 8, amp: 0.3, wave: 5, nz });
    shapes[name] = toPath(rings, true);
    console.log(`  hình ${name}: ${km2.toFixed(1)} km², ${rings.length} vòng`);
  }

  // 4. Sông hẹp (chưa có mặt nước): nét, bỏ phần đã nằm trong mặt nước; bỏ đoạn ngắn dưới 1,2 km.
  const inWater = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < nx && j < ny && water[j * nx + i] > 0;
  };
  // Chỗ mặt nước thật sự được vẽ: sông hẹp bị làm mịn mất, hoặc vụn quá nên bỏ, thì vẫn cần nét.
  const shown = new Uint8Array(N);
  fillRings(shown, nx, ny, waterRings.map((r) => r.map(([x, y]) => [(x / f.widthU) * nx, (y / f.heightU) * ny])), 1);
  const covered = base.thinRivers
    ? (x, y) => {
        const i = Math.floor(x), j = Math.floor(y);
        return i >= 0 && j >= 0 && i < nx && j < ny && shown[j * nx + i] > 0;
      }
    : inWater;
  const lineLen = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const riverWays = els
    .filter((el) => el.type === "way" && el.tags?.waterway === "river" && el.geometry)
    .map((el) => ({ id: el.id, pts: el.geometry.map((p) => f.toGrid(p.lon, p.lat)) }));
  const riverLines = [];
  for (const { id, pts: way } of base.thinRivers ? joinLines(riverWays) : riverWays) {
    // Dòng dài bị mặt nước cắt thành khúc ngắn thì giữ cả khúc ngắn, để sông không đứt quãng.
    const minLen = base.thinRivers && lineLen(way.map(([gx, gy]) => f.gridToU(gx, gy))) >= 15 ? 1 : 15;
    let cur = [];
    const flush = () => {
      if (cur.length >= 2) {
        const pts = cur.map(([gx, gy]) => f.gridToU(gx, gy));
        if (lineLen(pts) >= minLen) riverLines.push(simplify(wobble(simplify(pts, pick(base.near ? 0.2 : 0.5, 2)), false, base.near ? 0.15 : 0.25, 5, nz, id % 997), pick(base.near ? 0.07 : 0.12, 1.6)));
      }
      cur = [];
    };
    for (const g of way) {
      if (covered(g[0], g[1]) || g[0] < 0 || g[1] < 0 || g[0] > nx || g[1] > ny) flush();
      else cur.push(g);
    }
    flush();
  }

  // 5. Địa hình từ SRTM: lấy mẫu trên lưới thưa hơn, mặt nước coi như 0 m, làm mịn, vạch các dải độ cao.
  const rf = makeFrame(base, base.reliefCellM);
  const tiles = [];
  for (let lat = Math.floor(rf.s); lat <= Math.floor(rf.n - 1e-9); lat++)
    for (let lon = Math.floor(rf.w); lon <= Math.floor(rf.e - 1e-9); lon++) tiles.push(await hgtTile(lat, lon));
  const elevAt = (lon, lat) => {
    const t = tiles.find((q) => lat >= q.lat && lat < q.lat + 1 && lon >= q.lon && lon < q.lon + 1);
    if (!t) return 0;
    const fx = (lon - t.lon) * (t.size - 1), fy = (t.lat + 1 - lat) * (t.size - 1);
    const x = Math.min(t.size - 2, Math.floor(fx)), y = Math.min(t.size - 2, Math.floor(fy));
    const at = (xx, yy) => {
      const v = t.raw.readInt16BE((yy * t.size + xx) * 2);
      return v < -1000 ? 0 : v;
    };
    const ax = fx - x, ay = fy - y;
    return (at(x, y) * (1 - ax) + at(x + 1, y) * ax) * (1 - ay) + (at(x, y + 1) * (1 - ax) + at(x + 1, y + 1) * ax) * ay;
  };
  const elev = new Float32Array(rf.nx * rf.ny);
  for (let j = 0; j < rf.ny; j++)
    for (let i = 0; i < rf.nx; i++) {
      const [lon, lat] = rf.cellLonLat(i, j);
      const [gx, gy] = f.toGrid(lon, lat);
      const wet = inWater(gx, gy);
      elev[j * rf.nx + i] = wet ? 0 : Math.max(0, elevAt(lon, lat));
    }
  const smooth = blur(elev, rf.nx, rf.ny, 1, 2);
  if (base.farBlur) {
    // Ra khỏi khung detail thì chuyển dần (trong 3 km) sang địa hình đã làm mịn mạnh.
    const far = blur(elev, rf.nx, rf.ny, base.farBlur, 2);
    const boxes = (base.detail ?? []).map((z) => [...rf.toGrid(z.box[0], z.box[3]), ...rf.toGrid(z.box[2], z.box[1])]);
    const edge = 3000 / base.reliefCellM;
    for (let j = 0; j < rf.ny; j++)
      for (let i = 0; i < rf.nx; i++) {
        const d = Math.min(Infinity, ...boxes.map(([x0, y0, x1, y1]) => Math.hypot(Math.max(x0 - i, 0, i - x1), Math.max(y0 - j, 0, j - y1))));
        const t = Math.min(1, d / edge);
        smooth[j * rf.nx + i] = smooth[j * rf.nx + i] * (1 - t) + far[j * rf.nx + i] * t;
      }
  }
  /**
   * Vòng chân một hòn núi đá trên lưới SRTM gốc, trong ô vuông cạnh 1 km: nâng dần mức cao tới khi vòng quanh đỉnh
   * tách hẳn khỏi sườn núi bên cạnh (không chạm mép ô, nhỏ hơn 0,2 km²).
   */
  const rockRing = (lon, lat) => {
    const n = 34, mid = n / 2, step = 1 / 3600;
    const at = (i, j) => [lon + (i - mid) * step, lat - (j - mid) * step];
    const win = Array.from({ length: n * n }, (_, c) => elevAt(...at((c % n) + 0.5, Math.floor(c / n) + 0.5)));
    const floor = [...win].sort((p, q) => p - q)[Math.floor(win.length * 0.4)];
    const around = (r) => {
      let inside = false;
      for (let i = 0, k = r.length - 1; i < r.length; k = i++)
        if (r[i][1] > mid !== r[k][1] > mid && mid < ((r[k][0] - r[i][0]) * (mid - r[i][1])) / (r[k][1] - r[i][1]) + r[i][0]) inside = !inside;
      return inside;
    };
    for (let h = floor + 8; h < elevAt(lon, lat); h += 3) {
      const [mp] = contours().size([n, n]).thresholds([h])(win);
      const ring = mp.coordinates.map((poly) => poly[0]).find(around);
      if (!ring) break;
      const pts = ring.slice(0, -1).map(([i, j]) => rf.gridToU(...rf.toGrid(...at(i, j))));
      const free = ring.every(([i, j]) => i > 1 && j > 1 && i < n - 1 && j < n - 1);
      if (free && Math.abs(ringAreaU(pts)) < 20) return simplify(pts, 0.15);
    }
    throw new Error(`không tách được hòn núi ở ${lon}, ${lat}`);
  };
  const relief = [];
  let tol = base.reliefTol ?? 1.4, minAreaU = base.reliefMinAreaU ?? 30;
  if (base.detail) {
    const far = { tol, minAreaU };
    const zones = base.detail.map((z) => {
      const [x0, y0] = rf.gridToU(...rf.toGrid(z.box[0], z.box[3])), [x1, y1] = rf.gridToU(...rf.toGrid(z.box[2], z.box[1]));
      return { ...z, has: (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 };
    });
    const zoneAt = (x, y) => zones.find((z) => z.has(x, y)) ?? far;
    tol = (x, y) => zoneAt(x, y).tol;
    minAreaU = (x, y) => zoneAt(x, y).minAreaU;
  }
  for (const h of base.relief) {
    const rings = contourRings(smooth, rf.nx, rf.ny, h, rf, { tol, minAreaU, amp: 0.6, wave: 7, nz });
    // Hòn núi nhỏ vẽ ở hai dải liền nhau cho đậm hơn nền quanh nó.
    if (h === base.relief[1] || h === base.relief[2]) for (const [lon, lat] of base.rocks ?? []) rings.push(rockRing(lon, lat));
    if (rings.length) relief.push({ h, d: toPath(rings, true) });
  }

  // 6. Đỉnh nổi bật: cao nhất trong bán kính ~2,5 km, trên 120 m, cách nhau ít nhất 4 km; tối đa 24 đỉnh (hoặc maxPeaks).
  const peaks = [];
  const R = Math.round(2500 / base.reliefCellM);
  for (let j = R; j < rf.ny - R; j++)
    for (let i = R; i < rf.nx - R; i++) {
      const v = smooth[j * rf.nx + i];
      if (v < 120) continue;
      let top = true;
      for (let jj = -R; jj <= R && top; jj++) for (let ii = -R; ii <= R; ii++) if (smooth[(j + jj) * rf.nx + i + ii] > v) { top = false; break; }
      if (top) peaks.push([...rf.gridToU(i + 0.5, j + 0.5), Math.round(elev[j * rf.nx + i])]);
    }
  peaks.sort((a, b) => b[2] - a[2]);
  const keptPeaks = [];
  for (const p of peaks) {
    if (keptPeaks.length >= (base.maxPeaks ?? 24)) break;
    if (keptPeaks.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > (base.peakGapU ?? 40))) keptPeaks.push(p);
  }

  const out = {
    id,
    note: base.note,
    bbox: base.bbox,
    unitM: UNIT_M,
    size: [Math.round(f.widthU * 10) / 10, Math.round(f.heightU * 10) / 10],
    credit: "Dữ liệu nền: © OpenStreetMap contributors (ODbL 1.0); độ cao SRTM của NASA/USGS.",
    water: toPath(waterRings, true),
    flats: toPath(flatRings, true),
    rivers: toPath(riverLines, false),
    relief,
    peaks: keptPeaks.map(([x, y, h]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, h]),
    ...(base.peakU ? { peakU: base.peakU } : {}),
    shapes,
  };
  mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${id}.json`);
  const json = JSON.stringify(out);
  writeFileSync(file, json + "\n");
  console.log(
    `  → ${path.relative(ROOT, file)}: ${(json.length / 1024).toFixed(1)} KB · nước ${waterRings.length} vòng · bãi triều ${flatRings.length} · sông ${riverLines.length} · ${relief.length} dải cao · ${keptPeaks.length} đỉnh`,
  );
}

const wanted = process.argv.slice(2);
for (const id of wanted.length ? wanted : Object.keys(BASES)) await build(id);
