import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ChatTurn } from "@/lib/chatProtocol";
import { PRESENT_YEAR } from "@/lib/media/catalog";
import {
  BATTLES,
  battlesFor,
  parseSaBanCode,
  saBanCode,
  saBanCodesFor,
  sanitizeSaBanRef,
  stageIndex,
} from "@/lib/saBan/catalog";
import {
  arrowShape,
  bridgeStrokes,
  closestArc,
  drawSchedule,
  fitCamera,
  placeLabels,
  pointAlong,
  project,
  trackOf,
  zoomBetween,
  type Pt,
} from "@/lib/saBan/geometry";
import { legendOf } from "@/lib/saBan/legend";
import { hasSaBanData, loadSaBan, type LoadedSaBan } from "@/lib/saBan/load";
import { edgeDistance, insideEvenOdd, pathRings, wetness, type Wetness } from "@/lib/saBan/terrain";
import type { BaseMap, Box, LonLat } from "@/lib/saBan/types";
import { decideShot, parseDecision, responseSchema, type DirectorModelCall } from "@/lib/server/director";
import { KeyPool } from "@/lib/server/keyPool";
import { lacksDiacritics } from "@/lib/vietText";

// Sa bàn trận đánh (Phase 8): danh mục, dữ liệu từng trận, tài liệu docs/sa-ban/<trận>.md phải khớp nhau; quân thủy
// ở trên nước; chữ đủ dấu; nhân vật chỉ thấy trận trong đời mình; AI Đạo diễn chọn sa bàn trong cùng lượt gọi.

const CHARACTERS = Object.keys(PRESENT_YEAR) as (keyof typeof PRESENT_YEAR)[];
const loadAll = async (): Promise<LoadedSaBan[]> => Promise.all(BATTLES.map((b) => loadSaBan(b.id)));
const inBox = ([lon, lat]: LonLat, [w, s, e, n]: readonly number[]) => lon >= w && lon <= e && lat >= s && lat <= n;

// ── Tài liệu từng trận ──
interface DocStage {
  n: number;
  title: string;
  id: string;
  lines: Record<string, string>;
}

function readDoc(battleId: string): string {
  return readFileSync(path.resolve(import.meta.dirname, "..", "docs", "sa-ban", `${battleId}.md`), "utf8");
}

/** Các mục "### N. Tên (`mã`)" trong phần "## Các giai đoạn", mỗi mục là các dòng "- Nhãn: nội dung". */
function docStages(md: string): DocStage[] {
  const section = md.split(/^## Các giai đoạn\s*$/m)[1]?.split(/^## /m)[0] ?? "";
  return section
    .split(/^### /m)
    .slice(1)
    .map((block) => {
      const [head, ...rest] = block.split("\n");
      const m = /^(\d+)\. (.+) \(`([a-z0-9-]+)`\)\s*$/.exec(head.trim());
      const lines: Record<string, string> = {};
      for (const l of rest) {
        const lm = /^- ([^:]+): (.+)$/.exec(l.trim());
        if (lm) lines[lm[1]] = lm[2];
      }
      return { n: Number(m?.[1]), title: m?.[2] ?? head, id: m?.[3] ?? "", lines };
    });
}

/** "[106,55; 20,68] đến [107,08; 21,00]" → [106.55, 20.68, 107.08, 21.0]. */
function docBox(s: string): number[] {
  const m = /\[(\d+,\d+); (\d+,\d+)\] đến \[(\d+,\d+); (\d+,\d+)\]/.exec(s);
  return m ? m.slice(1).map((v) => Number(v.replace(",", "."))) : [];
}

// Chữ UTF-8 bị đọc nhầm thành Windows-1252 ("Ã¡", "Ä‘", "Æ°", "áº", "á»") hoặc ký tự thay thế.
const MOJIBAKE = /[ÃÄÆ][\u0080-¿‘’“”†‡•…‰ŒœŠš–—™]|á[º»]|�/;

describe("sa bàn: danh mục, dữ liệu, tài liệu", () => {
  it("mỗi trận trong danh mục có dữ liệu, có tài liệu, mã giai đoạn khớp theo thứ tự", async () => {
    expect(BATTLES.length).toBeGreaterThan(0);
    for (const info of BATTLES) {
      expect(hasSaBanData(info.id), info.id).toBe(true);
      expect(existsSync(path.resolve(import.meta.dirname, "..", "docs", "sa-ban", `${info.id}.md`)), info.id).toBe(true);
      const { battle } = await loadSaBan(info.id);
      expect(battle.id).toBe(info.id);
      expect(battle.stages.map((s) => s.id)).toEqual(info.stages.map((s) => s.id));
      expect(new Set(info.stages.map((s) => s.id)).size).toBe(info.stages.length);
    }
  });

  it("tài liệu ghi đúng tên, thời điểm, khung nhìn, gợi ý chọn và số nguồn của từng giai đoạn", async () => {
    for (const { battle } of await loadAll()) {
      const info = BATTLES.find((b) => b.id === battle.id)!;
      const doc = docStages(readDoc(battle.id));
      expect(doc.map((d) => d.id), battle.id).toEqual(battle.stages.map((s) => s.id));
      battle.stages.forEach((st, i) => {
        const d = doc[i];
        const where = `${battle.id}/${st.id}`;
        expect(d.n, where).toBe(i + 1);
        expect(d.title, where).toBe(info.stages[i].title);
        const box = docBox(d.lines["Khung nhìn"] ?? "");
        expect(box, where).toHaveLength(4);
        box.forEach((v, j) => expect(v, `${where} khung[${j}]`).toBeCloseTo(st.camera[j], 6));
        expect((d.lines["Thời điểm"] ?? "").toLowerCase().startsWith(st.time.toLowerCase()), where).toBe(true);
        expect(d.lines["Chọn khi"], where).toBe(`${info.stages[i].when}.`);
        expect((d.lines["Nguồn"] ?? "").split(";").length, where).toBe(st.sources.length);
      });
    }
  });

  it("giai đoạn nào cũng có nguồn sử liệu, có diễn biến, khung nhìn nằm trong nền", async () => {
    for (const { battle, base } of await loadAll()) {
      const [W, S, E, N] = base.bbox;
      for (const st of battle.stages) {
        const where = `${battle.id}/${st.id}`;
        expect(st.sources.length, where).toBeGreaterThan(0);
        for (const src of st.sources) {
          expect(src.work.trim(), where).not.toBe("");
          expect(src.at.trim(), where).not.toBe("");
        }
        expect(st.summary.length, where).toBeGreaterThan(40);
        const [w, s, e, n] = st.camera;
        expect(w < e && s < n, where).toBe(true);
        expect(w >= W && e <= E && s >= S && n <= N, where).toBe(true);
      }
    }
  });

  it("mọi chữ hiện trên sa bàn và chú giải đủ dấu, chuẩn NFC, không lỗi mã hóa", async () => {
    for (const { battle } of await loadAll()) {
      const texts: string[] = [
        battle.geoNote,
        ...battle.sides.map((s) => s.name),
        ...battle.places.map((p) => p.name),
        ...battle.oldGeo.flatMap((g) => [g.label, g.source]),
        ...battle.stages.flatMap((st) => [
          st.time,
          st.summary,
          ...st.units.map((u) => u.label),
          ...st.marks.flatMap((m) => (m.label ? [m.label] : [])),
          ...st.sources.flatMap((s) => [s.work, s.at]),
        ]),
        ...legendOf(battle).symbols.map((e) => e.label),
        ...legendOf(battle).sides.map((e) => e.label),
      ];
      const info = BATTLES.find((b) => b.id === battle.id)!;
      texts.push(info.name, ...info.stages.flatMap((s) => [s.title, s.short, s.when]));
      for (const t of texts) {
        expect(t, t).toBe(t.normalize("NFC"));
        expect(MOJIBAKE.test(t), t).toBe(false);
        expect(lacksDiacritics(t), t).toBe(false);
      }
    }
  });

  it("mã quân, mã mũi tên không trùng trong một giai đoạn; một mã quân giữ nguyên bên và binh chủng qua các giai đoạn", async () => {
    for (const { battle } of await loadAll()) {
      const sides = new Set(battle.sides.map((s) => s.id));
      const kindOf = new Map<string, string>();
      for (const st of battle.stages) {
        const where = `${battle.id}/${st.id}`;
        for (const list of [st.units, st.moves, st.marks]) {
          expect(new Set(list.map((x) => x.id)).size, where).toBe(list.length);
        }
        for (const u of st.units) {
          expect(sides.has(u.side), `${where} ${u.id}`).toBe(true);
          const sig = `${u.side}/${u.kind}`;
          expect(kindOf.get(u.id) ?? sig, `${where} ${u.id}`).toBe(sig);
          kindOf.set(u.id, sig);
        }
        for (const mv of st.moves) expect(sides.has(mv.side), `${where} ${mv.id}`).toBe(true);
      }
    }
  });

  it("đạo quân đi theo mũi tên: cùng giai đoạn, cùng bên; điểm cuối mũi tên là vị trí người đi đầu", async () => {
    for (const { battle } of await loadAll()) {
      for (const st of battle.stages) {
        for (const mv of st.moves) {
          const where = `${battle.id}/${st.id}/${mv.id}`;
          expect(mv.path.length, where).toBeGreaterThanOrEqual(2);
          if (!mv.units?.length) continue;
          const riders = mv.units.map((id) => st.units.find((u) => u.id === id));
          riders.forEach((u, i) => expect(u, `${where}: không có quân ${mv.units![i]}`).toBeDefined());
          for (const u of riders) expect(u!.side, where).toBe(mv.side);
          const end = mv.path[mv.path.length - 1];
          expect(riders[0]!.at[0], where).toBeCloseTo(end[0], 9);
          expect(riders[0]!.at[1], where).toBeCloseTo(end[1], 9);
        }
      }
    }
  });

  it("mọi đạo quân nằm trong khung nhìn của giai đoạn; mọi tọa độ nằm trong nền", async () => {
    for (const { battle, base } of await loadAll()) {
      const pts: LonLat[] = [
        ...battle.places.map((p) => p.at),
        ...battle.oldGeo.flatMap((g) => [...(g.ring ?? []), ...(g.labelAt ? [g.labelAt] : [])]),
      ];
      for (const st of battle.stages) {
        for (const u of st.units) expect(inBox(u.at, st.camera), `${battle.id}/${st.id}/${u.id}`).toBe(true);
        pts.push(...st.units.map((u) => u.at), ...st.moves.flatMap((m) => m.path));
        pts.push(...st.marks.flatMap((m) => [...(m.area ?? []), ...(m.line ?? []), ...(m.at ? [m.at] : [])]));
      }
      for (const p of pts) expect(inBox(p, base.bbox), `${battle.id} ${p.join(",")}`).toBe(true);
    }
  });
});

/**
 * Chỗ thuyền đi được. Khung nhìn cả vùng (cao hơn 60 km) vẽ sông bằng nét mảnh: lệch khỏi lòng sông không quá 1/75
 * chiều cao khung (chừng 4 px ở khung minh họa) thì sông vẫn nằm dưới thân mũi tên, dưới ký hiệu thuyền.
 */
const navigable = (base: BaseMap, [w, s, , n]: Box) => {
  const tall = project(base, [w, s])[1] - project(base, [w, n])[1];
  const tol = tall > 600 ? tall / 75 : 0;
  return (at: Wetness) => at.wet || Math.min(at.edge, at.river) <= tol;
};

describe("sa bàn: thủy quân trên nước, bộ binh trên cạn", () => {
  it("quân thủy ở trên mặt nước, quân bộ, kỵ, tượng không ở dưới nước (chủ tướng ở đâu cũng được)", async () => {
    for (const { battle, base } of await loadAll()) {
      const wet = wetness(base, battle);
      for (const st of battle.stages) {
        const floats = navigable(base, st.camera);
        for (const u of st.units) {
          if (u.kind === "chu-tuong") continue;
          const w = wet(project(base, u.at));
          const where = `${battle.id}/${st.id}/${u.id} (cách mép nước ${w.edge.toFixed(2)})`;
          // Sát mép nước dưới 50 m thì coi như đúng chỗ (đường bờ của nền là bờ ngày nay, vẽ mảnh).
          if (w.edge < 0.5) continue;
          expect(u.kind === "thuy" ? floats(w) : w.wet, where).toBe(u.kind === "thuy");
        }
      }
    }
  });

  it("mũi tên của thủy quân đi trên mặt nước (ít nhất 90% chiều dài)", async () => {
    for (const { battle, base } of await loadAll()) {
      const wet = wetness(base, battle);
      for (const st of battle.stages) {
        const floats = navigable(base, st.camera);
        for (const mv of st.moves) {
          const lead = st.units.find((u) => u.id === mv.units?.[0]);
          if (lead?.kind !== "thuy") continue;
          const t = trackOf(mv.path.map((p) => project(base, p)));
          let dry = 0;
          const n = 200;
          for (let i = 0; i <= n; i++) if (!floats(wet(pointAlong(t, (t.total * i) / n)))) dry++;
          expect(1 - dry / (n + 1), `${battle.id}/${st.id}/${mv.id}`).toBeGreaterThanOrEqual(0.9);
        }
      }
    }
  });

  it("bãi cọc cắm dưới lòng sông (tâm vùng cọc ở trên mặt nước)", async () => {
    for (const { battle, base } of await loadAll()) {
      const wet = wetness(base, battle);
      for (const st of battle.stages) {
        for (const m of st.marks) {
          if (m.kind !== "coc" || !m.area) continue;
          const pts = m.area.map((p) => project(base, p));
          const c: Pt = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
          expect(wet(c).wet, `${battle.id}/${st.id}/${m.id}`).toBe(true);
        }
      }
    }
  });
});

describe("sa bàn: nhân vật chỉ thấy trận trong đời mình", () => {
  it("mỗi nhân vật chỉ có mã sa bàn của trận không muộn hơn năm hiện tại của mình", () => {
    for (const c of CHARACTERS) {
      const codes = new Set(saBanCodesFor(c));
      for (const b of BATTLES) {
        const allowed = b.year <= PRESENT_YEAR[c];
        expect(battlesFor(c).includes(b), `${c} ${b.id}`).toBe(allowed);
        for (const s of b.stages) expect(codes.has(saBanCode(b.id, s.id)), `${c} ${b.id}/${s.id}`).toBe(allowed);
      }
    }
    expect(saBanCodesFor("ngo-quyen")).toContain("bach-dang-938/nhu-dich");
    expect(saBanCodesFor("ngo-quyen").some((c) => c.startsWith("bach-dang-1288/"))).toBe(false);
    expect(saBanCodesFor("khong-co-nhan-vat-nay")).toEqual([]);
  });

  it("đọc mã sa bàn và tham chiếu trong lịch sử: mã lạ thì bỏ", () => {
    expect(parseSaBanCode("bach-dang-938/nhu-dich")).toEqual({ battle: "bach-dang-938", stage: "nhu-dich" });
    for (const bad of ["bach-dang-938/khong-co", "khong-co/nhu-dich", "bach-dang-938", "bach-dang-938/nhu-dich/x", "", 42, null]) {
      expect(parseSaBanCode(bad), String(bad)).toBeNull();
    }
    expect(sanitizeSaBanRef({ kind: "sa-ban", battle: "bach-dang-938", stage: "phan-cong", extra: 1 })).toEqual({
      kind: "sa-ban",
      battle: "bach-dang-938",
      stage: "phan-cong",
    });
    expect(sanitizeSaBanRef({ kind: "sa-ban", battle: "bach-dang-938", stage: "khong-co" })).toBeNull();
    expect(sanitizeSaBanRef({ kind: "video", battle: "bach-dang-938", stage: "nhu-dich" })).toBeNull();
    const info = BATTLES[0];
    expect(stageIndex(info, info.stages[info.stages.length - 1].id)).toBe(info.stages.length - 1);
    expect(stageIndex(info, "khong-co")).toBe(-1);
  });
});

describe("sa bàn: AI Đạo diễn chọn trong cùng lượt gọi", () => {
  const ask = (text: string): ChatTurn[] => [{ role: "user", text }];
  const pool = () => new KeyPool(["k1", "k2"]);

  it("lược đồ có trường saBan chỉ gồm mã nhân vật được xem và 'none'", () => {
    const codes = saBanCodesFor("ngo-quyen");
    const schema = responseSchema(["bach-dang-938"], { saBanCodes: codes }) as {
      properties: Record<string, { enum?: string[] }>;
      required: string[];
    };
    expect(schema.properties.saBan.enum).toEqual([...codes, "none"]);
    expect(schema.required).toContain("saBan");
  });

  it("AI chọn sa bàn: trả sa bàn đúng trận và giai đoạn, bỏ ảnh, chỉ một lượt gọi AI", async () => {
    let calls = 0;
    let codes: string[] | undefined;
    const call: DirectorModelCall = async (_k, req) => {
      calls++;
      codes = req.saBanCodes;
      return JSON.stringify({ reason: "hỏi nhử địch", topic: "bach-dang-938", saBan: "bach-dang-938/nhu-dich" });
    };
    const o = await decideShot({
      characterId: "ngo-quyen",
      messages: ask("Ngài nhử quân Nam Hán vào bãi cọc thế nào?"),
      pool: pool(),
      call,
      enabled: true,
    });
    expect(calls).toBe(1);
    expect(codes).toEqual(saBanCodesFor("ngo-quyen"));
    expect(o.shot).toMatchObject({ kind: "sa-ban", battle: "bach-dang-938", stage: "nhu-dich" });
    expect(o.topicId).toBeNull();
    expect(o.source).toBe("ai");
  });

  it("mã sa bàn ngoài danh sách của nhân vật (trận sau đời mình, mã lạ) bị bỏ, không vẽ tranh thay", () => {
    const allowed = new Set(saBanCodesFor("ngo-quyen"));
    for (const sb of ["bach-dang-1288/phan-cong", "bach-dang-938/khong-co", "xyz"]) {
      const d = parseDecision(JSON.stringify({ reason: "r", topic: "none", saBan: sb }), new Set(["bach-dang-938"]), { saBan: allowed });
      expect(d, sb).toEqual({ topicId: null, reason: "r" });
    }
    const withPainting = parseDecision(
      JSON.stringify({ reason: "r", topic: "none", saBan: "bach-dang-938/phan-cong", painting: { need: true } }),
      new Set(["bach-dang-938"]),
      { saBan: allowed, painting: true },
    );
    expect(withPainting).toEqual({ topicId: null, reason: "r", saBan: { battle: "bach-dang-938", stage: "phan-cong" } });
  });
});

describe("sa bàn: chú giải", () => {
  it("Bạch Đằng 938: có màu hai bên, mũi tên tiến và rút, bãi cọc gần đúng và cọc chìm lúc triều lên", async () => {
    const { battle } = await loadSaBan("bach-dang-938");
    const lg = legendOf(battle);
    expect(lg.sides.map((s) => s.label)).toEqual(["Quân Ngô Quyền", "Quân Nam Hán"]);
    const keys = lg.symbols.map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["unit-thuy", "unit-chu-tuong", "state-an", "state-tan", "mark-coc", "mark-coc-chim", "old-bai-trieu", "water"]));
    expect(keys.some((k) => k.startsWith("move-tien"))).toBe(true);
    expect(keys.some((k) => k.startsWith("move-rut"))).toBe(true);
    expect(lg.symbols.find((s) => s.key === "mark-coc-chim")?.glyph).toMatchObject({ t: "mark", kind: "coc", sunk: true });
    expect(lg.hasApprox).toBe(true);
  });

  it("chú giải chỉ ghi ký hiệu trận ấy có dùng: cầu phao ở trận 1789, bãi cọc ở hai trận Bạch Đằng, đầm lầy ở hai trận sau", async () => {
    const nh = await loadSaBan("ngoc-hoi-dong-da-1789");
    expect(legendOf(nh.battle).sides.map((s) => s.label)).toEqual(["Quân Tây Sơn", "Quân Thanh", "Vua tôi Lê Chiêu Thống"]);
    const having = async (key: string) => {
      const ids: string[] = [];
      for (const { battle } of await loadAll()) if (legendOf(battle).symbols.some((s) => s.key === key)) ids.push(battle.id);
      return ids;
    };
    expect(await having("mark-cau")).toEqual(["ngoc-hoi-dong-da-1789"]);
    expect(await having("mark-coc")).toEqual(["bach-dang-938", "bach-dang-1288"]);
    expect(await having("old-dam-lay")).toEqual(["chi-lang-xuong-giang-1427", "ngoc-hoi-dong-da-1789"]);
  });
});

describe("sa bàn: hình học", () => {
  it("đổi tọa độ: góc tây bắc của nền về (0, 0), góc đông nam về cỡ nền", () => {
    const base = { bbox: [106, 20, 107, 21] as const, size: [100, 120] as [number, number] };
    expect(project(base, [106, 21])).toEqual([0, 0]);
    const se = project(base, [107, 20]);
    expect(se[0]).toBeCloseTo(100, 9);
    expect(se[1]).toBeCloseTo(120, 9);
  });

  it("đường đi: độ dài, điểm theo độ dài (kẹp hai đầu), độ dài tới điểm gần nhất", () => {
    const t = trackOf([
      [0, 0],
      [10, 0],
    ]);
    expect(t.total).toBeCloseTo(10, 6);
    const mid = pointAlong(t, 5);
    expect(mid[0]).toBeCloseTo(5, 6);
    expect(mid[1]).toBeCloseTo(0, 6);
    expect(pointAlong(t, -3)).toEqual(t.pts[0]);
    expect(pointAlong(t, 99)).toEqual(t.pts[t.pts.length - 1]);
    expect(closestArc(t, [3, 2])).toBeCloseTo(3, 6);
    expect(closestArc(t, [-5, 1])).toBeCloseTo(0, 6);
  });

  it("lịch vẽ mũi tên: lần lượt cách nhau một nhịp; đạo quân đi hai mũi thì mũi sau chờ mũi trước vẽ xong", () => {
    const steps = drawSchedule(
      [
        { units: ["a"], lenPx: 420 },
        { units: ["b"], lenPx: 0 },
        { units: ["a"], lenPx: 5000 },
        { lenPx: 100 },
      ],
      0.35,
      0.45,
    );
    expect(steps[0].start).toBeCloseTo(0.35, 9);
    expect(steps[0].dur).toBeCloseTo(1.55, 9);
    expect(steps[1].start).toBeCloseTo(0.8, 9);
    expect(steps[1].dur).toBeCloseTo(0.75, 9);
    expect(steps[2].start).toBeCloseTo(1.9, 9); // chờ mũi trước của "a" (0,35 + 1,55)
    expect(steps[2].dur).toBeCloseTo(1.6, 9);
    expect(steps[3].start).toBeCloseTo(2.35, 9);
  });

  it("mũi tên có quân đi theo thì dừng trước ký hiệu một đoạn, mũi tên quá ngắn thì không cắt", () => {
    const style = { tail: 2, shaft: 5.5, headLen: 15, headW: 15 };
    const path: Pt[] = [
      [0, 0],
      [100, 0],
    ];
    const full = arrowShape(path, 1, style)!;
    const cut = arrowShape(path, 1, style, 30)!;
    expect(full.samples[full.samples.length - 1][0]).toBeCloseTo(100, 3);
    expect(cut.samples[cut.samples.length - 1][0]).toBeCloseTo(70, 1);
    const short = arrowShape(
      [
        [0, 0],
        [20, 0],
      ],
      1,
      style,
      30,
    )!;
    expect(short.samples[short.samples.length - 1][0]).toBeCloseTo(20, 3);
    expect(arrowShape([[0, 0]], 1, style)).toBeNull();
  });

  it("đặt chữ: không tràn khung, hai chữ không đè nhau, tránh ký hiệu của quân khác", () => {
    const glyph = { x: -9, y: -9, w: 18, h: 18 };
    const view = { w: 200, h: 120 };
    const items = [
      { id: "a", at: [192, 60] as Pt, glyph, w: 70, h: 14 },
      { id: "b", at: [150, 60] as Pt, glyph, w: 70, h: 14 },
      { id: "c", at: [8, 8] as Pt, glyph, w: 60, h: 14 },
    ];
    const out = placeLabels(items, [], view);
    const rects = items.map((it) => {
      const off = out.get(it.id)!;
      return { x: it.at[0] + off[0], y: it.at[1] + off[1], w: it.w, h: it.h };
    });
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(4);
      expect(r.y).toBeGreaterThanOrEqual(4);
      expect(r.x + r.w).toBeLessThanOrEqual(view.w - 4);
      expect(r.y + r.h).toBeLessThanOrEqual(view.h - 4);
    }
    const hit = (p: { x: number; y: number; w: number; h: number }, q: { x: number; y: number; w: number; h: number }) =>
      p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
    expect(hit(rects[0], rects[1])).toBe(false);
    items.forEach((it, i) =>
      items.forEach((other, j) => {
        if (i === j) return;
        const g = { x: other.at[0] + glyph.x, y: other.at[1] + glyph.y, w: glyph.w, h: glyph.h };
        expect(hit(rects[i], g), `chữ ${it.id} đè ký hiệu ${other.id}`).toBe(false);
      }),
    );
  });

  it("đặt chữ: không chui xuống dưới góc có chữ hay nút cố định", () => {
    const glyph = { x: -9, y: -9, w: 18, h: 18 };
    const item = { id: "a", at: [130, 40] as Pt, glyph, w: 60, h: 14 };
    const badge = { x: 100, y: 0, w: 140, h: 50 };
    const free = placeLabels([item], [], { w: 300, h: 200 }).get("a")!;
    expect(free[0]).toBeGreaterThan(0); // chỗ trống thì chữ ở bên phải
    const off = placeLabels([item], [], { w: 300, h: 200 }, [badge]).get("a")!;
    const r = { x: item.at[0] + off[0], y: item.at[1] + off[1] };
    expect(r.x + item.w <= badge.x || r.x >= badge.x + badge.w || r.y >= badge.y + badge.h).toBe(true);
  });

  it("khung nhìn: vừa hộp, không lộ ngoài nền; nền hẹp hơn khung một chút thì phóng thêm cho kín, hẹp nhiều thì để nguyên", () => {
    const base = { bbox: [0, 0, 1, 1] as const, size: [100, 100] as [number, number] };
    const pad = { t: 10, r: 10, b: 10, l: 10 };
    // Hộp ở góc tây bắc: khung bị đẩy vào trong nền, hộp vẫn nằm trong khung.
    const corner = fitCamera(base, [0, 0.8, 0.2, 1], 220, 220, pad);
    expect(corner.k).toBeCloseTo(10, 9);
    expect(corner.cx - 110 / corner.k).toBeCloseTo(0, 9);
    expect(corner.cy - 110 / corner.k).toBeCloseTo(0, 9);
    // Khung ngang 210×120, hộp cao cả nền: vừa hộp thì k = 1, cần k = 2,1 mới kín ngang, nên để nguyên.
    expect(fitCamera(base, [0, 0, 1, 1], 210, 120, pad).k).toBeCloseTo(1, 9);
    // Hộp cao nửa nền: vừa hộp k = 2, kín ngang k = 2,1: phóng thêm 5%.
    const near = fitCamera(base, [0, 0.25, 1, 0.75], 210, 120, { ...pad, l: 0, r: 0 });
    expect(near.k).toBeCloseTo(2.1, 9);
    expect(near.cx).toBeCloseTo(50, 9);
  });

  it("phóng xa giữa hai khung nhìn: đúng hai đầu, độ phóng đổi theo cấp số nhân, có một điểm đứng yên trên màn hình", () => {
    const a = { cx: 600, cy: 900, k: 0.2 };
    const b = { cx: 1250, cy: 480, k: 3.2 };
    for (const key of ["cx", "cy", "k"] as const) {
      expect(zoomBetween(a, b, 0)[key]).toBeCloseTo(a[key], 6);
      expect(zoomBetween(a, b, 1)[key]).toBeCloseTo(b[key], 6);
    }
    const mid = zoomBetween(a, b, 0.5);
    expect(mid.k).toBeCloseTo(0.8, 9);
    const fx = (b.cx * b.k - a.cx * a.k) / (b.k - a.k);
    const fy = (b.cy * b.k - a.cy * a.k) / (b.k - a.k);
    expect((fx - mid.cx) * mid.k).toBeCloseTo((fx - a.cx) * a.k, 6);
    expect((fy - mid.cy) * mid.k).toBeCloseTo((fy - a.cy) * a.k, 6);
    // Cùng độ phóng thì chỉ lia.
    expect(zoomBetween(a, { ...b, k: a.k }, 0.5)).toEqual({ cx: 925, cy: 690, k: 0.2 });
  });

  it("cầu phao: liền thì một mặt cầu, đứt thì hai khúc và thiếu thuyền ở giữa", () => {
    const count = (d: string, ch: string) => d.split(ch).length - 1;
    const whole = bridgeStrokes([0, 0], [10, 0], 6, false);
    const broken = bridgeStrokes([0, 0], [10, 0], 6, true);
    expect(count(whole.deck, "M")).toBe(1);
    expect(count(broken.deck, "M")).toBe(2);
    expect(count(whole.boats, "M")).toBe(11);
    expect(count(broken.boats, "M")).toBeLessThan(11);
    expect(bridgeStrokes([0, 0], [0, 0], 6, true)).toEqual({ deck: "", boats: "" });
  });

  it("đọc hình nước của nền: nhiều vòng, luật evenodd, khoảng cách tới mép", () => {
    const rings = pathRings("M0 0h10v10h-10z M3 3l4 0 0 4 -4 0z");
    expect(rings).toHaveLength(2);
    expect(insideEvenOdd(rings, [1, 1])).toBe(true);
    expect(insideEvenOdd(rings, [5, 5])).toBe(false); // trong lỗ
    expect(insideEvenOdd(rings, [12, 5])).toBe(false);
    expect(edgeDistance(rings, [5, 5])).toBeCloseTo(2, 9);
    expect(edgeDistance(rings, [1, 5])).toBeCloseTo(1, 9);
  });
});
