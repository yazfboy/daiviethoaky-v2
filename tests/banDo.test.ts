import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { camOf, lerpCam, mucCaNuoc, project, toScreen, transformFor, viewRect } from "@/lib/banDo/camera";
import { THOI_KY_HIEN } from "@/lib/banDo/hien";
import { HIT, MARK, NAME_H, SUB_H, chuBienDao, layoutMap, overlaps, thayDao, type Rect } from "@/lib/banDo/layout";
import nenJson from "@/lib/banDo/nen.json";
import { BANDO_SCRIPT, DUNG_MS, GIU_CHU_MS } from "@/lib/banDo/phien";
import { chaikin } from "@/lib/banDo/smooth";
import { THOI_KY } from "@/lib/banDo/thoiKy";
import type { NenBanDo } from "@/lib/banDo/types";
import { lacksDiacritics } from "@/lib/vietText";

// Bản đồ 4.000 năm trên trang chủ (Phase 11): dữ liệu trên web khớp tài liệu đã duyệt, điểm nào cũng có nguồn, chữ đủ dấu,
// không tên gọi nước ngoài cho hai quần đảo và Biển Đông, không sự kiện từ 1858, điểm nằm đúng vùng, bố cục không đè nhau.

const ROOT = path.resolve(__dirname, "..");
const DOC = readFileSync(path.join(ROOT, "docs/ban-do/thoi-ky.md"), "utf8");
const nen = nenJson as unknown as NenBanDo;
const P = nen.proj;
const MOJIBAKE = /[ÃÄÆ][\u0080-¿‘’“”†‡•…‰ŒœŠš–—™]|á[º»]|�/;
const NHAN_VAT: Record<string, string> = {
  "Ngô Quyền": "ngo-quyen",
  "Trần Hưng Đạo": "tran-hung-dao",
  "Nguyễn Trãi": "nguyen-trai",
  "Quang Trung": "quang-trung",
};

/**
 * Đo trong trình duyệt: vùng đặt điểm W×H, khung cả trang tính từ góc vùng ấy, và ô thẻ nhân vật (chỉ màn rộng che nền
 * cạnh bản đồ).
 */
const SIZES: [name: string, W: number, H: number, trang: Rect, the: Rect | null][] = [
  ["360×740", 320, 342, [-20, -208, 340, 694], null],
  ["390×844", 350, 363, [-20, -187, 370, 697], null],
  ["768×1024", 689, 560, [-32, -148, 721, 814], null],
  ["1280×720", 428, 312, [-48, -173, 1217, 510], [484, -133, 1169, 384]],
  ["1903×877", 576, 462, [-251, -164, 1652, 657], [632, -104, 1400, 510]],
  ["1920×1080", 576, 508, [-260, -243, 1660, 781], [632, -94, 1400, 546]],
  ["2560×1440", 576, 544, [-580, -405, 1980, 979], [632, -76, 1400, 564]],
];

/** Bộ đọc tài liệu riêng của test (không dùng lại script sinh dữ liệu), để bắt chỗ sửa tay một bên. */
function readDoc() {
  const periods: { id: string; ten: string; khoang: string; tomTat: string; nhanVat?: string; diem: Record<string, string>[] }[] = [];
  let cur: (typeof periods)[number] | null = null;
  let pt: Record<string, string> | null = null;
  for (const line of DOC.split(/\r?\n/)) {
    const h2 = line.match(/^## (?:\d+\. )?(?:Khung kết: )?(.+) \(`([a-z0-9-]+)`\)$/);
    const h3 = line.match(/^### (.+) \(`([a-z0-9-]+)`\)$/);
    if (h2) {
      cur = { id: h2[2], ten: h2[1], khoang: "", tomTat: "", diem: [] };
      periods.push(cur);
      pt = null;
    } else if (h3 && cur) {
      pt = { id: h3[2], ten: h3[1] };
      cur.diem.push(pt);
    } else if (cur && line.startsWith("- ")) {
      if (pt) {
        for (const part of line.slice(2).split(" · ")) {
          const i = part.indexOf(": ");
          if (part === "**Gần đúng**" || part === "**Chắc chắn**") pt.muc = part;
          else if (i > 0) pt[part.slice(0, i)] = part.slice(i + 2);
        }
      } else {
        const i = line.indexOf(": ");
        const k = line.slice(2, i);
        const v = line.slice(i + 2);
        if (k === "Khoảng năm") cur.khoang = v.replace(/\.$/, "").replace(/\s*\([^)]*\)$/, "");
        if (k === "Dòng thời gian ghi") cur.khoang = v.replace(/^"|"\.?$/g, "");
        if (k === "Tóm tắt") cur.tomTat = v;
        if (k === "Một câu") cur.tomTat = v.replace(/^"|"$/g, "");
        if (k === "Thẻ sáng") cur.nhanVat = NHAN_VAT[v.replace(/\s*\(.*$/, "")];
      }
    }
  }
  return periods;
}
const num = (s: string) => Number(s.replace(",", "."));

describe("dữ liệu bản đồ 4.000 năm", () => {
  it("tài liệu đã có dòng duyệt của chủ dự án", () => {
    expect(DOC).toMatch(/Trạng thái: \*\*Đã duyệt ngày \d{2}\/\d{2}\/\d{4}\*\*/);
  });

  it("dữ liệu trên web khớp tài liệu đã duyệt", () => {
    const doc = readDoc();
    expect(THOI_KY.map((t) => t.id)).toEqual(doc.map((t) => t.id));
    for (const [i, t] of THOI_KY.entries()) {
      const d = doc[i];
      expect(t.ten, t.id).toBe(d.ten);
      expect(t.khoang, t.id).toBe(d.khoang);
      expect(t.tomTat, t.id).toBe(d.tomTat);
      expect(t.nhanVat, t.id).toBe(d.nhanVat);
      expect(t.diem.map((x) => x.id), t.id).toEqual(d.diem.map((x) => x.id));
      for (const [j, x] of t.diem.entries()) {
        const y = d.diem[j];
        const where = `${t.id}/${x.id}`;
        expect(x.ten, where).toBe(y.ten);
        expect(x.nam, where).toBe(y["Năm"]);
        expect(x.tenNay, where).toBe(y["Tên ngày nay"]);
        expect(x.moTa, where).toBe(y["Mô tả"]);
        expect(x.ganDung, where).toBe(y.muc === "**Gần đúng**");
        expect(x.nhanVat, where).toBe(y["Nhân vật"] ? NHAN_VAT[y["Nhân vật"]] : undefined);
        const c = y["Tọa độ"].match(/^\[([\d,]+); ([\d,]+)\]$/)!;
        expect(x.toaDo, where).toEqual([num(c[1]), num(c[2])]);
        // Nguồn trên web = nguồn trong tài liệu, bỏ ghi chú nội bộ.
        const src = y["Nguồn"]
          .replace(/\s*\(cần đối chiếu[^)]*\)/g, "")
          .replace(/^như sa bàn `[^`]+` đã duyệt:\s*/, "")
          .replace(/\bHLNTC\b/g, "Hoàng Lê nhất thống chí")
          .trim();
        expect(x.nguon, where).toBe(src);
      }
    }
  });

  it("8–10 thời kỳ và khung kết; đủ thời kỳ chứa 938, 1288, 1428, 1789; mỗi thời kỳ 2–6 điểm", () => {
    const ket = THOI_KY.at(-1)!;
    expect(ket.id).toBe("ngay-nay");
    expect(ket.diem).toHaveLength(0);
    expect(ket.khung).toBe("toan-quoc");
    const ky = THOI_KY.slice(0, -1);
    expect(ky.length).toBeGreaterThanOrEqual(8);
    expect(ky.length).toBeLessThanOrEqual(10);
    for (const t of ky) {
      expect(t.diem.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.diem.length, t.id).toBeLessThanOrEqual(6);
    }
    const range = (t: (typeof ky)[number]) => {
      const ys = [...t.khoang.matchAll(/(\d{3,4})( TCN)?/g)].map((m) => (m[2] ? -Number(m[1]) : Number(m[1])));
      return [Math.min(...ys), Math.max(...ys)];
    };
    const want: [number, string][] = [
      [938, "ngo-quyen"],
      [1288, "tran-hung-dao"],
      [1428, "nguyen-trai"],
      [1789, "quang-trung"],
    ];
    for (const [year, nv] of want) {
      const t = ky.find((k) => {
        const [a, b] = range(k);
        return a <= year && year <= b && k.nhanVat === nv;
      });
      expect(t, `${year}`).toBeDefined();
    }
    // Chỉ bốn thời kỳ ấy làm sáng thẻ nhân vật.
    expect(ky.filter((k) => k.nhanVat).length).toBe(4);
  });

  it("điểm nào cũng đủ trường, có nguồn; điểm gắn nhân vật trỏ đúng 4 người", () => {
    const ids = new Set<string>();
    for (const t of THOI_KY)
      for (const d of t.diem) {
        const where = `${t.id}/${d.id}`;
        expect(ids.has(d.id), where).toBe(false);
        ids.add(d.id);
        for (const k of ["ten", "tenNay", "nam", "moTa", "nguon"] as const) expect(d[k].trim().length, `${where} ${k}`).toBeGreaterThan(2);
        expect(d.nguon.length, where).toBeGreaterThan(12);
        expect(["kinh-do", "tran", "dia-danh", "su-kien"]).toContain(d.loai);
        expect(typeof d.ganDung, where).toBe("boolean");
        if (d.nhanVat) expect(Object.values(NHAN_VAT)).toContain(d.nhanVat);
      }
  });

  it("chữ đủ dấu, chuẩn NFC, không lỗi mã hóa", () => {
    const texts = THOI_KY.flatMap((t) => [t.ten, t.tenNgan, t.tomTat, ...t.diem.flatMap((d) => [d.ten, d.tenNay, d.moTa, d.nguon])]);
    for (const s of texts) {
      expect(s, s).toBe(s.normalize("NFC"));
      expect(MOJIBAKE.test(s), s).toBe(false);
      expect(lacksDiacritics(s), s).toBe(false);
    }
  });

  it("không có sự kiện từ năm 1858 về sau", () => {
    for (const t of THOI_KY)
      for (const s of [t.khoang, t.tomTat, ...t.diem.flatMap((d) => [d.nam, d.moTa])])
        for (const m of s.matchAll(/(?<![\d,.])(\d{4})(?![\d,])(?! TCN)/g)) expect(Number(m[1]), s).toBeLessThan(1858);
  });

  it("chuyện truyền thuyết ghi rõ; lời về nước láng giềng không dùng chữ 'giặc'", () => {
    for (const t of THOI_KY)
      for (const s of [t.tomTat, ...t.diem.map((d) => d.moTa)]) {
        expect(/giặc/i.test(s), s).toBe(false);
        if (/thần Kim Quy|rồng vàng|vua Hùng|Nam quốc sơn hà/.test(s)) expect(s, s).toMatch(/theo truyền thuyết/i);
      }
  });
});

describe("chủ quyền và tên gọi", () => {
  const FORBIDDEN = /Paracel|Spratly|Tây Sa|Nam Sa|Xisha|Nansha|South China Sea|Biển Nam Trung Hoa|nine[- ]dash|chín đoạn/i;
  const files = [
    "src/lib/banDo/nen.json",
    "src/lib/banDo/thoiKy.ts",
    ...readdirSync(path.join(ROOT, "src/lib/banDo")).map((f) => `src/lib/banDo/${f}`),
    ...readdirSync(path.join(ROOT, "src/components/banDo")).map((f) => `src/components/banDo/${f}`),
    "docs/ban-do/thoi-ky.md",
  ];

  it("giao diện và dữ liệu không có tên gọi nước ngoài cho hai quần đảo và Biển Đông", () => {
    for (const f of new Set(files)) expect(FORBIDDEN.test(readFileSync(path.join(ROOT, f), "utf8")), f).toBe(false);
  });

  it("nền có quần đảo Hoàng Sa và Trường Sa, chỉ là chấm đảo, không đường nào trên biển", () => {
    const inBox = ([x, y]: number[], [w, s, e, n]: number[]) => {
      const [x0, y0] = project(P, [w, n]);
      const [x1, y1] = project(P, [e, s]);
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    };
    expect(nen.hoangSa.length).toBeGreaterThan(5);
    expect(nen.truongSa.length).toBeGreaterThan(5);
    for (const d of nen.hoangSa) expect(inBox(d, [111.0, 15.5, 113.0, 17.3])).toBe(true);
    for (const d of nen.truongSa) expect(inBox(d, [111.5, 6.8, 116.6, 12.2])).toBe(true);
    // Vùng biển giữa bờ miền Trung và hai quần đảo: không có nét biên giới, bờ nước khác hay sông nào.
    const pts = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    for (const k of ["bienGioi", "boBan", "song"] as const) {
      const d = Array.isArray(nen[k]) ? (nen[k] as string[]).join("") : (nen[k] as string);
      expect(pts(d).some((p) => inBox(p, [110.5, 7.2, 116.6, 18.0])), k).toBe(false);
    }
  });

  it("khung cả nước: đất liền, quần đảo Hoàng Sa và quần đảo Trường Sa hiện trọn trên nền trang", () => {
    for (const [name, W, H, trang] of SIZES) {
      const cam = camOf(P, "toan-quoc", W / H);
      const sees = ([x, y]: [number, number]) => x > trang[0] && x < trang[2] && y > trang[1] && y < trang[3];
      for (const ll of [
        [102.14, 22.4],
        [105.3, 23.39],
        [104.7, 8.56],
        [109.46, 12.9],
      ] as [number, number][])
        expect(sees(toScreen(cam, W, H, project(P, ll))), `${name} ${ll}`).toBe(true);
      // Hai quần đảo nằm trong chính vùng đặt điểm, không khuất sau thẻ hay chữ.
      for (const [x, y] of [...nen.hoangSa, ...nen.truongSa]) {
        const [sx, sy] = toScreen(cam, W, H, [x, y]);
        expect(sx > 0 && sx < W && sy > 0 && sy < H, name).toBe(true);
      }
    }
  });

  it("vùng xa chỉ là hình đất và nét bờ nằm ngoài vùng vẽ kỹ; không có đảo Đông Sa, bãi Scarborough", () => {
    const [x0, y0, x1, y1] = nen.ky;
    const pts = (d: string) => [...d.matchAll(/(-?\d+) (-?\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    for (const [x, y] of pts(nen.boXa)) expect(x > x0 + 130 && x < x1 - 130 && y > y0 + 130 && y < y1 - 130, `${x} ${y}`).toBe(false);
    for (const ll of [
      [116.72, 20.7],
      [117.75, 15.15],
    ] as [number, number][]) {
      const [x, y] = project(P, ll);
      expect(pts(nen.xa + nen.boXa).some((q) => Math.hypot(q[0] - x, q[1] - y) < 60)).toBe(false);
    }
  });
});

/** Vòng đất liền Việt Nam (km) từ path nền. */
const vnRings = nen.vn
  .split("M")
  .filter(Boolean)
  .map((p) => {
    const n = p.replace("Z", "").trim().split(/\s+/).map(Number);
    const r: [number, number][] = [];
    for (let i = 0; i + 1 < n.length; i += 2) r.push([n[i], n[i + 1]]);
    return r;
  });
const insideRing = ([x, y]: [number, number], r: [number, number][]) => {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  return inside;
};
const distToVn = (p: [number, number]) =>
  vnRings.some((r) => insideRing(p, r)) ? 0 : Math.min(...vnRings.flat().map(([x, y]) => Math.hypot(x - p[0], y - p[1])));

describe("vị trí điểm", () => {
  it("mọi điểm nằm trên đất Việt Nam ngày nay (cửa sông cách bờ tối đa 8 km) hoặc ở quần đảo Hoàng Sa", () => {
    for (const t of THOI_KY)
      for (const d of t.diem) {
        const p = project(P, d.toaDo);
        const hs = nen.hoangSa.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 80);
        expect(hs || distToVn(p) <= 8, `${t.id}/${d.id} cách đất ${distToVn(p).toFixed(1)} km`).toBe(true);
      }
  });

  it("điểm của mỗi thời kỳ nằm trong khung nhìn của thời kỳ ấy", () => {
    for (const t of THOI_KY)
      for (const aspect of [296 / 296, 552 / 405]) {
        const r = viewRect(camOf(P, t.khung, aspect), aspect);
        for (const d of t.diem) {
          const [x, y] = project(P, d.toaDo);
          expect(x > r[0] && x < r[2] && y > r[1] && y < r[3], `${t.id}/${d.id}`).toBe(true);
        }
      }
  });
});

/** Bề rộng chữ ước lượng: Hina Mincho khoảng 0,5 em mỗi ký tự, Literata 0,56. */
const measure = (text: string, kind: "name" | "sub" | "fixed") => text.length * (kind === "name" ? 16 * 0.5 : kind === "sub" ? 12.5 * 0.56 : 14 * 0.5) + 2;

describe("bố cục điểm và chữ", () => {
  for (const [name, W, H, trang, the] of SIZES)
    it(`${name}: nút bấm có ô 44 px riêng, tên không tràn khung, không đè nhau; chữ chủ quyền luôn hiện`, () => {
      for (const t of THOI_KY) {
        const cam = camOf(P, t.khung, W / H);
        const pts = t.diem.map((d) => {
          const [x, y] = toScreen(cam, W, H, project(P, d.toaDo));
          return { id: d.id, x, y, name: d.ten, sub: d.nam };
        });
        const toan = mucCaNuoc(P, cam, W / H);
        expect(toan, `${name} ${t.id}`).toBe(t.khung === "toan-quoc");
        const fixed = chuBienDao(P, cam, W, H, toan, trang, (id) => thayDao(id === "hoang-sa" ? nen.hoangSa : nen.truongSa, cam, W, H, trang, the));
        // Khung vùng có ô định vị ở góc dưới trái; khung cả nước không có ô nào.
        const locW = Math.round(Math.min(W * 0.2, 96));
        const loc: Rect = [0, H - 8 - Math.round(locW * 1.183), locW, H - 8];
        const the_ = the ? [the] : [];
        const out = layoutMap(pts, fixed, W, H, toan ? the_ : [loc, ...the_], measure, trang);
        const where = `${name} ${t.id}`;
        // Ô bấm trong khung, không chồng nhau.
        for (const [i, a] of out.points.entries()) {
          expect(a.bx - HIT / 2 >= -0.5 && a.by - HIT / 2 >= -0.5 && a.bx + HIT / 2 <= W + 0.5 && a.by + HIT / 2 <= H + 0.5, `${where} ${a.id}`).toBe(true);
          for (const b of out.points.slice(i + 1))
            expect(Math.max(Math.abs(a.bx - b.bx), Math.abs(a.by - b.by)) >= HIT - 0.5, `${where} ${a.id}/${b.id}`).toBe(true);
        }
        // Tên điểm: trong khung, không đè nhau, không đè ký hiệu điểm khác, không đè chữ cố định và ô phụ.
        const labels = out.points.flatMap((p) =>
          p.label ? [{ id: p.id, r: [p.label.x, p.label.y, p.label.x + p.label.w, p.label.y + NAME_H + (p.label.showSub ? SUB_H : 0)] as Rect }] : [],
        );
        const marks = out.points.map((p) => ({ id: p.id, r: [p.bx - MARK / 2, p.by - MARK / 2, p.bx + MARK / 2, p.by + MARK / 2] as Rect }));
        for (const [i, l] of labels.entries()) {
          expect(l.r[0] >= 0 && l.r[1] >= 0 && l.r[2] <= W && l.r[3] <= H, `${where} ${l.id} tràn`).toBe(true);
          for (const m of labels.slice(i + 1)) expect(overlaps(l.r, m.r), `${where} ${l.id}/${m.id}`).toBe(false);
          for (const m of marks) if (m.id !== l.id) expect(overlaps(l.r, m.r), `${where} ${l.id} đè ${m.id}`).toBe(false);
          for (const f of out.fixed) expect(overlaps(l.r, f.rect), `${where} ${l.id} đè ${f.id}`).toBe(false);
          if (!toan) expect(overlaps(l.r, loc), `${where} ${l.id} đè ô định vị`).toBe(false);
        }
        for (const f of out.fixed) {
          expect(f.rect[0] >= trang[0] && f.rect[2] <= trang[2] && f.rect[1] >= trang[1] && f.rect[3] <= trang[3], `${where} ${f.id} tràn`).toBe(true);
          if (the) expect(overlaps(f.rect, the), `${where} ${f.id} sau thẻ`).toBe(false);
          if (!toan) expect(overlaps(f.rect, loc), `${where} ${f.id} đè ô định vị`).toBe(false);
        }
        // Trên nền trang còn thấy quần đảo nào (không khuất sau thẻ) thì phải có tên quần đảo ấy; khuất hẳn thì không ghi tên lơ lửng.
        for (const [id, dao] of [
          ["hoang-sa", nen.hoangSa],
          ["truong-sa", nen.truongSa],
        ] as const) {
          expect(out.fixed.some((f) => f.id === id), `${where} tên ${id}`).toBe(toan || thayDao(dao, cam, W, H, trang, the));
        }
        if (toan) {
          expect(out.fixed.map((f) => f.id).sort(), where).toEqual(["bien-dong", "hoang-sa", "truong-sa"]);
          for (const f of out.fixed) {
            for (const g of out.fixed) if (g.id !== f.id) expect(overlaps(f.rect, g.rect), `${where} ${f.id}/${g.id}`).toBe(false);
            for (const m of marks) expect(overlaps(f.rect, m.r), `${where} ${f.id} đè ${m.id}`).toBe(false);
          }
        }
        // Ở màn rộng, điểm nào cũng hiện được tên.
        if (W >= 552) expect(labels.length, where).toBe(out.points.length);
      }
    });
});

describe("khung nhìn, chuỗi trang chủ", () => {
  it("lia: hai đầu đúng khung, transform rỗng khi trùng khung", () => {
    const a = camOf(P, "toan-quoc", 1.3);
    const b = camOf(P, THOI_KY[2].khung, 1.3);
    expect(lerpCam(a, b, 0)).toEqual(a);
    const end = lerpCam(a, b, 1);
    expect(end.w).toBeCloseTo(b.w, 6);
    expect(end.cx).toBeCloseTo(b.cx, 6);
    expect(transformFor(a, a, 500, 400)).toBe("translate(0.00px, 0.00px) scale(1.00000)");
  });

  it("giữ chữ 3–4 giây, mỗi thời kỳ 6–8 giây; tải lại trong phiên hoặc giảm chuyển động thì hiện thẳng bản đồ", () => {
    expect(GIU_CHU_MS).toBeGreaterThanOrEqual(3000);
    expect(GIU_CHU_MS).toBeLessThanOrEqual(4000);
    expect(DUNG_MS).toBeGreaterThanOrEqual(6000);
    expect(DUNG_MS).toBeLessThanOrEqual(8000);
    expect(BANDO_SCRIPT).toContain("sessionStorage");
    expect(BANDO_SCRIPT).toContain("prefers-reduced-motion");
  });

  it("các khung đang hiện kết thúc bằng khung Việt Nam ngày nay", () => {
    expect(THOI_KY_HIEN.at(-1)?.id).toBe("ngay-nay");
    expect(THOI_KY_HIEN.length).toBeGreaterThanOrEqual(2);
  });

  it("làm mượt sông giữ điểm đầu, cuối", () => {
    expect(chaikin("M0 0 10 0 10 10")).toMatch(/^M0 0 .* 10 10$/);
  });
});
