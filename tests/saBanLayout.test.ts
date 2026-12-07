import { describe, expect, it } from "vitest";
import { BATTLES } from "@/lib/saBan/catalog";
import { placeLabels, type Pt, type Rect } from "@/lib/saBan/geometry";
import { fixedCorners, frameBar, frameOf, glyphBox, labelBox, layoutStage, pastEdge, stageArrows, stageCamera, type Measure } from "@/lib/saBan/layout";
import { loadSaBan } from "@/lib/saBan/load";

// Chữ trên sa bàn (Phase 8) ở mọi giai đoạn, mọi cỡ khung hay gặp: tên quân luôn hiện, không chui dưới nút, không đè nhau,
// không đè ký hiệu của quân khác; bản đồ kín khung.

/** Bề rộng chữ ước lượng theo số đo thật trong trình duyệt: Literata khoảng 0,56 em mỗi ký tự, Hina Mincho 0,45. */
const measure: Measure = (text, px, style) => text.length * px * (style === "tuong" ? 0.45 : 0.56);

const FRAMES: [name: string, w: number, h: number, big: boolean, button: boolean][] = [
  ["điện thoại 360", 360, 202, false, true],
  ["điện thoại 375", 375, 211, false, true],
  ["điện thoại 412", 412, 232, false, true],
  ["máy tính bảng nhỏ", 600, 337, false, true],
  ["máy tính bảng dọc", 320, 412, false, false],
  ["khung minh họa", 416, 348, false, false],
  ["khung minh họa, màn thấp", 416, 240, false, false],
  ["xem lớn", 944, 846, true, false],
  ["xem lớn, màn thấp", 790, 620, true, false],
  ["xem lớn trên điện thoại", 375, 373, true, false],
];

const area = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

describe("chữ trên sa bàn", () => {
  for (const info of BATTLES) {
    it(`${info.id}: tên quân đọc được ở mọi cỡ khung`, async () => {
      const { battle, base } = await loadSaBan(info.id);
      const bad: string[] = [];
      for (const [name, w, h, big, button] of FRAMES) {
        const frame = frameOf(w, h, big, button);
        for (const [i, stage] of battle.stages.entries()) {
          const camera = stageCamera(base, stage.camera, frame);
          // Khung dọc hẹp có thể thấy quá mép nền (đã có lề giấy kẻ viền); các khung khác phải kín.
          if (w > h * 0.9 && pastEdge(base, camera, frame)) bad.push(`${name}, ${i + 1}. ${stage.id}: hở mép nền`);
          const barPx = frameBar(base, camera.k, big).px;
          const arrows = stageArrows(base, stage, camera.k, frame.size).filter((a) => a !== null);
          const out = layoutStage({ battle, base, stage, frame, camera, arrows, barPx, measure });
          const corners = fixedCorners(frame, barPx);
          const at = `${name}, ${i + 1}. ${stage.id}`;
          out.items.forEach((it, k) => {
            const r = labelBox(it, out.offsets);
            const text = it.lines.join(" ");
            if (r.x < 3.9 || r.y < 3.9 || r.x + r.w > w - 3.9 || r.y + r.h > h - 3.9) bad.push(`${at}: "${text}" tràn khung`);
            corners.forEach((c, ci) => {
              if (area(r, c) > 12) bad.push(`${at}: "${text}" đè góc ${ci} ${Math.round(area(r, c))} px²`);
            });
            out.items.forEach((other, j) => {
              if (j === k) return;
              const g = area(r, glyphBox(other));
              if (g > 12) bad.push(`${at}: "${text}" đè ký hiệu "${other.lines.join(" ")}" ${Math.round(g)} px²`);
              const t = area(r, labelBox(other, out.offsets));
              if (j > k && t > 6) bad.push(`${at}: "${text}" đè chữ "${other.lines.join(" ")}" ${Math.round(t)} px²`);
            });
          });
        }
      }
      expect(bad).toEqual([]);
    });
  }

  it("xếp lại sau lượt đầu: chữ đặt trước nhường chỗ khi chữ đặt sau chỉ còn chỗ ấy", () => {
    const glyph = { x: -9, y: -9, w: 18, h: 18 };
    const items = [
      { id: "a", at: [100, 50] as Pt, glyph, w: 60, h: 14 },
      { id: "b", at: [200, 50] as Pt, glyph, w: 60, h: 14 },
    ];
    // Chỉ còn dải giữa; bên phải b bị chặn, nên b phải đặt chữ bên trái, đúng chỗ bên phải mà a thích hơn.
    const walls = [
      { x: 0, y: 0, w: 300, h: 38 },
      { x: 0, y: 62, w: 300, h: 38 },
      { x: 209, y: 0, w: 91, h: 100 },
    ];
    const boxes = (list: typeof items) => {
      const out = placeLabels(list, [], { w: 300, h: 100 }, walls);
      return list.map((it) => labelBox(it, out));
    };
    expect(boxes([items[0]])[0].x).toBeGreaterThan(100);
    const [a, b] = boxes(items);
    expect(a.x + a.w).toBeLessThan(100);
    expect(b.x + b.w).toBeLessThan(200);
    expect(area(a, b)).toBe(0);
  });

  it("tên phụ (thành, đồn) tránh tên quân, tên quân không nhường tên phụ", () => {
    const glyph = { x: -9, y: -9, w: 18, h: 18 };
    const unit = { id: "quan", at: [100, 50] as Pt, glyph, w: 60, h: 14 };
    const fort = { id: "don", at: [190, 50] as Pt, glyph, w: 60, h: 14, weak: true };
    const alone = placeLabels([unit], [], { w: 300, h: 100 }).get("quan");
    const out = placeLabels([unit, fort], [], { w: 300, h: 100 });
    expect(out.get("quan")).toEqual(alone);
    expect(area(labelBox(unit, out), labelBox(fort, out))).toBe(0);
  });
});
