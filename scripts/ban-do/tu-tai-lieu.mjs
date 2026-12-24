// Sinh src/lib/banDo/thoiKy.ts từ tài liệu đã duyệt docs/ban-do/thoi-ky.md (Phase 11). Chạy lại mỗi khi tài liệu đổi:
//
//   node scripts/ban-do/tu-tai-lieu.mjs
//
// tests/banDo.test.ts đọc lại tài liệu bằng bộ đọc riêng và so với dữ liệu trên web, nên sửa tay file .ts sẽ bị bắt.
// Khi đưa lên web: bỏ ghi chú nội bộ "(cần đối chiếu …)", bỏ tiền tố "như sa bàn `…` đã duyệt:", viết đủ tên HLNTC.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const DOC = path.join(ROOT, "docs", "ban-do", "thoi-ky.md");
const OUT = path.join(ROOT, "src", "lib", "banDo", "thoiKy.ts");

const NHAN_VAT = {
  "Ngô Quyền": "ngo-quyen",
  "Trần Hưng Đạo": "tran-hung-dao",
  "Nguyễn Trãi": "nguyen-trai",
  "Quang Trung": "quang-trung",
};
const LOAI = { "kinh đô": "kinh-do", "trận đánh": "tran", "địa danh": "dia-danh", "sự kiện": "su-kien" };

const num = (s) => Number(s.trim().replace(",", "."));
const clean = (s) =>
  s
    .replace(/\s*\(cần đối chiếu[^)]*\)/g, "")
    .replace(/^như sa bàn `[^`]+` đã duyệt:\s*/, "")
    .replace(/\bHLNTC\b/g, "Hoàng Lê nhất thống chí")
    .trim();

export function parseDoc(md) {
  const lines = md.split(/\r?\n/);
  const short = lines
    .find((l) => l.startsWith("Dải mốc thời gian dùng tên ngắn:"))
    .replace("Dải mốc thời gian dùng tên ngắn:", "")
    .replace(/\.$/, "")
    .split(",")
    .map((s) => s.trim());
  const periods = [];
  let cur = null;
  let pt = null;
  for (const line of lines) {
    let m;
    if ((m = line.match(/^## (?:\d+\. )?(?:Khung kết: )?(.+) \(`([a-z0-9-]+)`\)$/))) {
      cur = { id: m[2], ten: m[1], diem: [] };
      periods.push(cur);
      pt = null;
    } else if ((m = line.match(/^### (.+) \(`([a-z0-9-]+)`\)$/)) && cur) {
      pt = { id: m[2], ten: m[1] };
      cur.diem.push(pt);
    } else if ((m = line.match(/^- ([^:]+): (.*)$/)) && cur) {
      const [, k, v] = m;
      if (pt) {
        if (k === "Loại") {
          for (const part of line.slice(2).split(" · ")) {
            const [pk, ...rest] = part.split(": ");
            const pv = rest.join(": ");
            if (pk === "Loại") pt.loai = LOAI[pv];
            else if (pk === "Năm") pt.nam = pv;
            else if (pk === "Tọa độ") {
              const c = pv.match(/^\[([\d,]+); ([\d,]+)\]$/);
              pt.toaDo = [num(c[1]), num(c[2])];
            } else if (pk === "Nhân vật") pt.nhanVat = NHAN_VAT[pv];
            else if (pk === "**Gần đúng**") pt.ganDung = true;
            else if (pk === "**Chắc chắn**") pt.ganDung = false;
          }
        } else if (k === "Tên ngày nay") pt.tenNay = v;
        else if (k === "Mô tả") pt.moTa = v;
        else if (k === "Nguồn") pt.nguon = v;
      } else if (k === "Khoảng năm") cur.khoang = v.replace(/\.$/, "").replace(/\s*\([^)]*\)$/, "");
      else if (k === "Tóm tắt") cur.tomTat = v;
      else if (k === "Một câu") cur.tomTat = v.replace(/^"|"$/g, "");
      else if (k === "Dòng thời gian ghi") cur.khoang = v.replace(/^"|"\.?$/g, "");
      else if (k === "Khung nhìn") {
        const c = v.match(/^\[([\d,]+); ([\d,]+)\] đến \[([\d,]+); ([\d,]+)\]\.$/);
        cur.khung = c ? [num(c[1]), num(c[2]), num(c[3]), num(c[4])] : v.startsWith("toàn quốc") ? "toan-quoc" : undefined;
      } else if (k === "Thẻ sáng") cur.nhanVat = NHAN_VAT[v.replace(/\s*\(.*$/, "")];
    }
  }
  const ket = periods.at(-1);
  if (ket) ket.khung ??= "toan-quoc";
  periods.forEach((p, i) => (p.tenNgan = short[i]));
  return periods;
}

const md = readFileSync(DOC, "utf8");
const periods = parseDoc(md).map((p) => ({
  id: p.id,
  ten: p.ten,
  tenNgan: p.tenNgan,
  khoang: p.khoang,
  tomTat: p.tomTat,
  khung: p.khung,
  ...(p.nhanVat ? { nhanVat: p.nhanVat } : {}),
  diem: p.diem.map((d) => ({
    id: d.id,
    loai: d.loai,
    ten: d.ten,
    tenNay: d.tenNay,
    nam: d.nam,
    toaDo: d.toaDo,
    ganDung: d.ganDung,
    ...(d.nhanVat ? { nhanVat: d.nhanVat } : {}),
    moTa: d.moTa,
    nguon: clean(d.nguon),
  })),
}));

const ts = `// Sinh tự động từ docs/ban-do/thoi-ky.md (đã duyệt) bởi scripts/ban-do/tu-tai-lieu.mjs. Không sửa tay.
import type { ThoiKy } from "./types";

export const THOI_KY: ThoiKy[] = ${JSON.stringify(periods, null, 2)};
`;
writeFileSync(OUT, ts);
console.log(`${periods.length} thời kỳ, ${periods.reduce((a, p) => a + p.diem.length, 0)} điểm → ${path.relative(ROOT, OUT)}`);
