"use client";

import {
  animate,
  AnimatePresence,
  m,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BANK,
  Footprint,
  GLYPH_BOX,
  INK,
  INK_SOFT,
  PAPER,
  Slash,
  TIDAL,
  TONE_FILL,
  TONE_LINE,
  UnitHalo,
  UnitShape,
  WATER,
  WATER_EDGE,
  WATER_TEXT,
} from "@/components/saBan/glyphs";
import {
  arrowShape,
  centroid,
  closestArc,
  drawSchedule,
  fitCamera,
  overlapsAny,
  placeLabels,
  pointAlong,
  project,
  scaleBar,
  splitLabel,
  stakeStrokes,
  toScreen,
  trackOf,
  type ArrowShape,
  type ArrowStyle,
  type DrawStep,
  type LabelInput,
  type Pad,
  type Pt,
  type Rect,
  type Track,
} from "@/lib/saBan/geometry";
import type { BaseMap, BattleData, Mark, Move, Place, SideTone, Unit, UnitKind } from "@/lib/saBan/types";

// Bản đồ sa bàn động (Phase 8). Nền vẽ bằng SVG trong một nhóm có phép biến đổi (lia, phóng) chạy bằng motion value,
// không render lại React mỗi khung hình. Ký hiệu quân và chữ nằm ở lớp màn hình, giữ nguyên cỡ khi phóng, vị trí
// chiếu lại theo khung nhìn mỗi khung hình. Mũi tên dựng sẵn ở độ phóng của giai đoạn đích nên dừng lại là đúng cỡ.
// Sang giai đoạn kế: khung nhìn lia tới, mũi tên giai đoạn trước mờ đi, mũi tên mới vẽ dần theo thứ tự, đạo quân đi
// theo đầu mũi tên của mình. Lùi lại hay nhảy cóc: quân trượt thẳng về chỗ, mũi tên vẽ lại.
// Không dùng filter SVG trên nhóm có chuyển động (nặng trên điện thoại).

/** Thời gian lia khung nhìn và trượt quân (giây). */
const CAM_S = 1.05;
const CAM_EASE = [0.45, 0.05, 0.25, 1] as const;
/** Mũi tên kế bắt đầu vẽ sau DRAW_GAP giây; thời gian vẽ từng mũi theo độ dài (drawSchedule). */
const DRAW_GAP = 0.45;
const DRAW_EASE = [0.3, 0, 0.25, 1] as const;
/** Bãi cọc chìm dưới nước triều: độ đậm. */
const SUNK = 0.3;
/** Mũi tên có quân đi theo dừng trước tâm ký hiệu ngần này px, để mũi không bị ký hiệu che. */
const TRIM: Record<UnitKind, number> = { thuy: 15, bo: 12, ky: 12, tuong: 14, "chu-tuong": 13 };

interface SizeSet {
  arrow: ArrowStyle;
  pad: Pad;
  glyph: number;
  unitFont: number;
  chiefFont: number;
  placeFont: number;
}

const SIZES: Record<"panel" | "big", SizeSet> = {
  panel: {
    arrow: { tail: 2, shaft: 5.5, headLen: 15, headW: 15 },
    pad: { t: 30, r: 22, b: 30, l: 22 },
    glyph: 1,
    unitFont: 12,
    chiefFont: 13,
    placeFont: 12,
  },
  big: {
    arrow: { tail: 2.5, shaft: 7, headLen: 19, headW: 19 },
    pad: { t: 44, r: 48, b: 44, l: 48 },
    glyph: 1.35,
    unitFont: 14,
    chiefFont: 15.5,
    placeFont: 13.5,
  },
};
/** Khung thấp (điện thoại): lề hẹp hơn để vùng cần xem to hơn. */
const PAD_SHORT: Pad = { t: 26, r: 14, b: 24, l: 14 };

const f2 = (v: number) => Math.round(v * 100) / 100;

/** Đo chữ bằng canvas (cùng font với SVG). Không có canvas (test) thì ước lượng. */
let measureCtx: CanvasRenderingContext2D | null | undefined;
function textWidth(text: string, font: string, px: number): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  }
  if (!measureCtx) return text.length * px * 0.56;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

/** Gán một motion value vào thuộc tính SVG, không qua React render. */
function useAttr<T extends string | number>(ref: React.RefObject<SVGElement | null>, name: string, mv: MotionValue<T>) {
  useMotionValueEvent(mv, "change", (v) => ref.current?.setAttribute(name, String(v)));
}

interface CamMV {
  cx: MotionValue<number>;
  cy: MotionValue<number>;
  k: MotionValue<number>;
  vw: MotionValue<number>;
  vh: MotionValue<number>;
}

/** Cách vào giai đoạn đang xem: mở sa bàn, sang giai đoạn kế, hay lùi, nhảy cóc. */
type Mode = "open" | "next" | "jump";

/** Một chặng đạo quân đi theo mũi tên: đi cùng đầu mũi tên, lùi sau `lag`, dừng ở `stop` (độ dài dọc đường). */
interface Leg {
  track: Track;
  start: number;
  dur: number;
  stop: number;
  lag: number;
}

export interface SaBanMapProps {
  battle: BattleData;
  base: BaseMap;
  /** Vị trí giai đoạn đang xem (từ 0). */
  stage: number;
  /** Cỡ lớn cho chế độ xem lớn. */
  big?: boolean;
  /** Tên đọc cho trình đọc màn hình. */
  label: string;
  describedBy?: string;
}

export const SaBanMap = memo(function SaBanMap(props: SaBanMapProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden" style={{ background: PAPER }}>
      {/* Khung bị ẩn (display: none) có cỡ 0: không vẽ, không chạy hoạt ảnh. */}
      {size.w > 1 && size.h > 1 && <Scene {...props} w={size.w} h={size.h} />}
      <span className="pointer-events-none absolute top-2 left-2 rounded-sm bg-[#efe4cc]/90 px-1.5 py-0.5 text-[12px] leading-tight text-ink-soft">
        Sơ đồ gần đúng
      </span>
    </div>
  );
});

function Scene({ battle, base, stage, big = false, label, describedBy, w, h }: SaBanMapProps & { w: number; h: number }) {
  const reduce = useReducedMotion() ?? false;
  // Xem lớn trên điện thoại: khung hẹp, dùng cỡ chữ, lề của khung minh họa để còn chỗ cho bản đồ.
  const S = SIZES[big && w >= 640 ? "big" : "panel"];
  const pad = h < 260 ? PAD_SHORT : S.pad;
  const si = Math.min(Math.max(stage, 0), battle.stages.length - 1);
  const st = battle.stages[si];
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const svgRef = useRef<SVGSVGElement>(null);

  // Cách vào giai đoạn, suy ra ngay lúc render khi số giai đoạn đổi (mẫu "state suy từ props" của React).
  const [entry, setEntry] = useState<{ stage: number; mode: Mode }>({ stage: si, mode: "open" });
  if (entry.stage !== si) setEntry({ stage: si, mode: si === entry.stage + 1 ? "next" : "jump" });
  const mode: Mode = entry.stage === si ? entry.mode : si === entry.stage + 1 ? "next" : "jump";

  // Font thật của SVG (Literata qua next/font) để đo chữ; đo lại khi font tải xong.
  const [fontKey, setFontKey] = useState({ family: "Georgia, serif", ready: false });
  useLayoutEffect(() => {
    const family = svgRef.current ? getComputedStyle(svgRef.current).fontFamily : "Georgia, serif";
    setFontKey((f) => (f.family === family ? f : { ...f, family }));
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) setFontKey((f) => (f.ready ? f : { ...f, ready: true }));
    });
    return () => {
      live = false;
    };
  }, []);

  // Xem lớn: nới khung nhìn ra một chút để thấy thêm vùng xung quanh, ký hiệu và chữ đã to hơn.
  const wide = S === SIZES.big;
  const target = useMemo(() => {
    const [x0, y0, x1, y1] = st.camera;
    const grow = wide ? 0.125 : 0;
    const box = [x0 - (x1 - x0) * grow, y0 - (y1 - y0) * grow, x1 + (x1 - x0) * grow, y1 + (y1 - y0) * grow] as const;
    return fitCamera(base, box, w, h, pad);
  }, [base, st.camera, w, h, pad, wide]);

  // Khung nhìn: motion value, lia và phóng khi đổi giai đoạn; đổi cỡ khung thì đặt ngay.
  const cam: CamMV = {
    cx: useMotionValue(target.cx),
    cy: useMotionValue(target.cy),
    k: useMotionValue(target.k),
    vw: useMotionValue(w),
    vh: useMotionValue(h),
  };
  const prevStage = useRef<number | null>(null);
  useLayoutEffect(() => {
    cam.vw.set(w);
    cam.vh.set(h);
    const first = prevStage.current === null;
    const changed = !first && prevStage.current !== si;
    prevStage.current = si;
    if (reduce || (!first && !changed)) {
      cam.cx.set(target.cx);
      cam.cy.set(target.cy);
      cam.k.set(target.k);
      return;
    }
    if (first) {
      // Mở sa bàn: khung nhìn khẽ phóng vào chỗ cần xem.
      cam.cx.set(target.cx);
      cam.cy.set(target.cy);
      cam.k.set(target.k * 0.93);
      const a = animate(cam.k, target.k, { duration: 0.9, ease: CAM_EASE });
      return () => a.stop();
    }
    const o = { duration: CAM_S, ease: CAM_EASE };
    const anims = [animate(cam.cx, target.cx, o), animate(cam.cy, target.cy, o), animate(cam.k, target.k, o)];
    return () => anims.forEach((a) => a.stop());
    // cam là các motion value ổn định.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, si, reduce, w, h]);

  const mapRef = useRef<SVGGElement>(null);
  const mapT = useTransform(
    () =>
      `translate(${f2(cam.vw.get() / 2 - cam.cx.get() * cam.k.get())} ${f2(cam.vh.get() / 2 - cam.cy.get() * cam.k.get())}) scale(${cam.k.get()})`,
  );
  useAttr(mapRef, "transform", mapT);

  const toneOf = useMemo(() => {
    const map = new Map(battle.sides.map((s) => [s.id, s.tone] as const));
    return (side: string): SideTone => map.get(side) ?? "giay";
  }, [battle.sides]);

  // Lịch vẽ mũi tên và các chặng đi của từng đạo quân trong giai đoạn đang xem.
  const plan = useMemo(() => {
    const t0 = mode === "open" ? 0.35 : CAM_S * 0.7;
    const tracks = st.moves.map((mv) => trackOf(mv.path.map((p) => project(base, p))));
    const steps: DrawStep[] = drawSchedule(
      st.moves.map((mv, i) => ({ units: mv.units, lenPx: tracks[i].total * target.k })),
      t0,
      DRAW_GAP,
    );
    const legs = new Map<string, Leg[]>();
    st.moves.forEach((mv, i) => {
      for (const id of mv.units ?? []) {
        if (!st.units.some((u) => u.id === id)) continue;
        const list = legs.get(id) ?? [];
        list.push({ track: tracks[i], start: steps[i].start, dur: steps[i].dur, stop: tracks[i].total, lag: 0 });
        legs.set(id, list);
      }
    });
    // Chặng cuối dừng ở vị trí của quân; người theo sau lùi sau đầu mũi tên đúng quãng còn lại.
    for (const [id, list] of legs) {
      const u = st.units.find((x) => x.id === id);
      const last = list[list.length - 1];
      if (!u) continue;
      last.stop = closestArc(last.track, project(base, u.at));
      last.lag = last.track.total - last.stop;
    }
    const end = steps.reduce((mx, s) => Math.max(mx, s.start + s.dur), 0);
    return { steps, legs, end };
  }, [st, base, target.k, mode]);

  // Mũi tên của giai đoạn đang xem, dựng ở độ phóng đích.
  const arrows = useMemo(() => {
    const out: { key: string; move: Move; shape: ArrowShape; step: DrawStep }[] = [];
    st.moves.forEach((mv, i) => {
      const lead = mv.units?.[0] ? st.units.find((u) => u.id === mv.units?.[0]) : undefined;
      const shape = arrowShape(
        mv.path.map((p) => project(base, p)),
        target.k,
        S.arrow,
        lead ? TRIM[lead.kind] * S.glyph : 0,
      );
      if (shape) out.push({ key: `${st.id}:${mv.id}`, move: mv, shape, step: plan.steps[i] });
    });
    return out;
  }, [st, base, target.k, S.arrow, S.glyph, plan]);

  // Lần đầu một bãi cọc xuất hiện trong trận thì vẽ như đang cắm; về sau chỉ hiện ra.
  const plantStage = useMemo(() => {
    const first = new Map<string, number>();
    battle.stages.forEach((s, i) => s.marks.forEach((mk) => first.has(mk.id) || first.set(mk.id, i)));
    return first;
  }, [battle.stages]);

  // Đặt chữ cho quân ở khung nhìn đích, tránh đè chữ khác, ký hiệu khác, mũi tên và các góc có chữ cố định.
  const fontFor = (px: number, chief: boolean, italic = false) =>
    `${italic ? "italic " : ""}${px}px ${chief ? `"Hina Mincho", ${fontKey.family}` : fontKey.family}`;
  const layout = useMemo(() => {
    const corners: Rect[] = [
      { x: 0, y: 0, w: 118, h: 30 },
      { x: w - (big ? 40 : 34), y: 0, w: big ? 40 : 34, h: big ? 50 : 42 },
      { x: 0, y: h - 34, w: big ? 124 : 96, h: 34 },
    ];
    const cornerPts: Pt[] = corners.flatMap((r) => {
      const pts: Pt[] = [];
      for (let x = r.x + 3; x < r.x + r.w; x += 7) for (let y = r.y + 3; y < r.y + r.h; y += 7) pts.push([x, y]);
      return pts;
    });
    const units = [...st.units].sort((a, b) => Number(b.kind === "chu-tuong") - Number(a.kind === "chu-tuong"));
    const items: (LabelInput & { lines: string[]; font: number })[] = units.map((u) => {
      const chief = u.kind === "chu-tuong";
      const px = chief ? S.chiefFont : S.unitFont;
      const lines = splitLabel(u.label, big ? 22 : 18);
      const wMax = Math.max(...lines.map((ln) => textWidth(ln, fontFor(px, chief), px)));
      const g = GLYPH_BOX[u.kind];
      return {
        id: u.id,
        at: toScreen(target, w, h, project(base, u.at)),
        glyph: { x: g.x * S.glyph, y: g.y * S.glyph, w: g.w * S.glyph, h: g.h * S.glyph },
        w: wMax + 4,
        h: lines.length * px * 1.2 + 2,
        lines,
        font: px,
      };
    });
    const arrowPts: Pt[] = arrows.flatMap((a) => a.shape.samples.map((p) => toScreen(target, w, h, p)));
    const offsets = placeLabels(items, [...arrowPts, ...cornerPts], { w, h });
    const unitBoxes: Rect[] = items.flatMap((it) => {
      const off = offsets.get(it.id) ?? [0, 0];
      return [
        { x: it.at[0] + off[0], y: it.at[1] + off[1], w: it.w, h: it.h },
        { x: it.at[0] + it.glyph.x, y: it.at[1] + it.glyph.y, w: it.glyph.w, h: it.glyph.h },
      ];
    });
    // Tên sông, biển, bãi triều: thử vài chỗ quanh điểm đặt, chọn chỗ đầu tiên không đè quân, chữ, mũi tên và
    // nằm trọn trong khung; không có chỗ nào thì ẩn ở giai đoạn này.
    const names: { id: string; text: string; at: Pt; kind: Place["kind"] | "old"; off: Pt; visible: boolean }[] = [];
    const taken: Rect[] = [...unitBoxes, ...corners];
    const hitsArrow = (r: Rect) => arrowPts.some(([x, y]) => x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 3);
    const inView = (r: Rect) => r.x >= 4 && r.y >= 4 && r.x + r.w <= w - 4 && r.y + r.h <= h - 4;
    const pushName = (id: string, text: string, mapAt: Pt, kind: Place["kind"] | "old") => {
      const italic = kind === "song" || kind === "bien" || kind === "old";
      const px = S.placeFont;
      const tw = textWidth(text, fontFor(px, false, italic), px) * (kind === "bien" ? 1.25 : 1);
      const at = toScreen(target, w, h, mapAt);
      const step = px + 5;
      const tries: Pt[] = [
        [0, 0],
        [0, -step],
        [0, step],
        [tw * 0.35, 0],
        [-tw * 0.35, 0],
        [0, -2 * step],
        [0, 2 * step],
      ];
      let chosen: { off: Pt; rect: Rect } | null = null;
      for (const off of tries) {
        const rect: Rect = { x: at[0] + off[0] - tw / 2 - 2, y: at[1] + off[1] - px * 0.75, w: tw + 4, h: px * 1.3 };
        if (inView(rect) && !overlapsAny(rect, taken, 0) && !hitsArrow(rect)) {
          chosen = { off, rect };
          break;
        }
      }
      if (chosen) taken.push(chosen.rect);
      names.push({ id, text, at: mapAt, kind, off: chosen?.off ?? [0, 0], visible: chosen !== null });
    };
    for (const p of battle.places) pushName(p.id, p.name, project(base, p.at), p.kind);
    for (const g of battle.oldGeo) {
      const at = g.labelAt ?? (g.ring ? centroidLonLat(g.ring) : null);
      if (at) pushName(`old-${g.id}`, g.label, project(base, at), "old");
    }
    return { items, offsets, names };
    // fontFor đổi theo fontKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, target, w, h, big, arrows, fontKey, battle.places, battle.oldGeo, base]);

  const bar = scaleBar(target.k, base.unitM, big ? 96 : 70);

  return (
    <svg
      ref={svgRef}
      width={w}
      height={h}
      viewBox={`0 0 ${f2(w)} ${f2(h)}`}
      role="img"
      aria-label={label}
      aria-describedby={describedBy}
      className="block font-serif select-none"
    >
      <g ref={mapRef} transform={mapT.get()}>
        <BaseLayers base={base} battle={battle} />
        <AnimatePresence initial={false}>
          {st.marks.map((mk) => (
            <m.g
              key={mk.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: mk.state === "chim" ? SUNK : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : 0.25 }}
            >
              <MarkShape mark={mk} base={base} k={target.k} reduce={reduce} plant={plantStage.get(mk.id) === si} />
            </m.g>
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {arrows.map((a) => (
            <Arrow
              key={a.key}
              id={`${uid}-${a.key.replace(/[^a-zA-Z0-9_-]/g, "_")}`}
              move={a.move}
              shape={a.shape}
              tone={toneOf(a.move.side)}
              start={a.step.start}
              dur={a.step.dur}
              reduce={reduce}
              size={base.size}
            />
          ))}
        </AnimatePresence>
      </g>

      <g pointerEvents="none">
        {layout.names.map((n) => (
          <PlaceName
            key={n.id}
            cam={cam}
            text={n.text}
            at={n.at}
            kind={n.kind}
            off={n.off}
            visible={n.visible}
            px={S.placeFont}
            reduce={reduce}
          />
        ))}
        <AnimatePresence initial={!reduce}>
          {[...layout.items].reverse().map((it) => {
            const u = st.units.find((x) => x.id === it.id)!;
            const legs = plan.legs.get(u.id);
            const first = legs?.[0];
            const last = legs?.[legs.length - 1];
            return (
              <UnitMark
                key={u.id}
                unit={u}
                tone={toneOf(u.side)}
                pos={project(base, u.at)}
                cam={cam}
                lines={it.lines}
                font={it.font}
                off={layout.offsets.get(u.id) ?? [12, -8]}
                scale={S.glyph}
                reduce={reduce}
                stage={si}
                mode={mode}
                legs={legs}
                appearAt={
                  first ? Math.max(0, first.start + (first.lag / (first.track.total || 1)) * first.dur * 0.8 - 0.1) : 0.3
                }
                activeAt={first ? first.start : 0.5}
                doneAt={last ? last.start + last.dur : plan.end || 0.9}
              />
            );
          })}
        </AnimatePresence>
        <ScaleBar cam={cam} km={bar.km} unitM={base.unitM} x={12} y={h - 12} big={big} />
        <NorthMark x={w - (big ? 22 : 18)} y={big ? 18 : 12} />
      </g>
    </svg>
  );
}

function centroidLonLat(ring: readonly (readonly [number, number])[]): readonly [number, number] {
  const c = centroid(ring.map((p) => [p[0], p[1]] as Pt));
  return [c[0], c[1]];
}

// ───────────── Nền ─────────────

/** Nền tĩnh: dải núi đồi, bãi, mặt nước, sông nhỏ, địa lý thời ấy, đỉnh núi. Không đổi theo giai đoạn. */
const BaseLayers = memo(function BaseLayers({ base, battle }: { base: BaseMap; battle: BattleData }) {
  const peaks = base.peaks.filter((p) => p[2] >= 250);
  return (
    <>
      {base.relief.map((r, i) => (
        <path
          key={r.h}
          d={r.d}
          fill={INK}
          fillOpacity={0.05 + i * 0.016}
          stroke={INK_SOFT}
          strokeOpacity={0.2}
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path d={base.flats} fill={WATER} fillOpacity={0.6} />
      <path
        d={base.water}
        fill={WATER}
        fillRule="evenodd"
        stroke={BANK}
        strokeOpacity={0.65}
        strokeWidth={0.7}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={base.rivers}
        fill="none"
        stroke={BANK}
        strokeOpacity={0.7}
        strokeWidth={0.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {battle.oldGeo.map((g) => {
        const d = g.shape ? base.shapes?.[g.shape] : g.ring ? ringPath(g.ring.map((p) => project(base, p))) : undefined;
        if (!d) return null;
        return (
          <path
            key={g.id}
            d={d}
            fill={g.kind === "bai-trieu" ? TIDAL : WATER}
            stroke={WATER_EDGE}
            strokeWidth={1}
            strokeDasharray="5 3.5"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      <path
        d={peaks.map(([x, y]) => `M${f2(x - 4.5)} ${f2(y + 2.6)}L${f2(x)} ${f2(y - 2.6)}L${f2(x + 4.5)} ${f2(y + 2.6)}`).join("")}
        fill="none"
        stroke={INK_SOFT}
        strokeOpacity={0.7}
        strokeWidth={1}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
});

function ringPath(pts: readonly Pt[]): string {
  return pts.map((p, i) => `${i ? "L" : "M"}${f2(p[0])} ${f2(p[1])}`).join("") + "Z";
}

// ───────────── Dấu: bãi cọc, thành, đồn ─────────────

function MarkShape({ mark, base, k, reduce, plant }: { mark: Mark; base: BaseMap; k: number; reduce: boolean; plant: boolean }) {
  const ring = useMemo(() => (mark.area ?? []).map((p) => project(base, p)), [mark.area, base]);
  const strokes = useMemo(() => (mark.kind === "coc" ? stakeStrokes(ring, k) : ""), [mark.kind, ring, k]);
  if (mark.kind === "coc" && ring.length >= 3) {
    return (
      <g>
        {mark.approx && (
          <path
            d={ringPath(ring)}
            fill="none"
            stroke={INK_SOFT}
            strokeWidth={0.9}
            strokeDasharray="3.5 2.5"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {/* Ở giai đoạn cắm cọc, cọc hiện lần lượt từng hàng như đang cắm (vẽ dần một path nhiều đoạn). */}
        <m.path
          d={strokes}
          fill="none"
          stroke={INK_SOFT}
          strokeWidth={1.25 / k}
          strokeLinecap="round"
          initial={reduce || !plant ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.4, delay: 0.5, ease: "easeInOut" }}
        />
      </g>
    );
  }
  // Thành, đồn: vùng thì viền đậm; điểm thì ký hiệu lũy nhỏ.
  if (ring.length >= 3) {
    return (
      <path
        d={ringPath(ring)}
        fill="none"
        stroke={INK}
        strokeWidth={2.2}
        strokeDasharray={mark.approx ? "5 3" : undefined}
        vectorEffect="non-scaling-stroke"
      />
    );
  }
  if (!mark.at) return null;
  const [x, y] = project(base, mark.at);
  const s = 1 / k;
  return (
    <path
      transform={`translate(${f2(x)} ${f2(y)}) scale(${s})`}
      d="M-11 7V-3h3v-3h3v3h3v-3h3v3h3v-3h3v3h3V7Z"
      fill={PAPER}
      stroke={INK}
      strokeWidth={1.4}
      strokeDasharray={mark.approx ? "3 2" : undefined}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
  );
}

// ───────────── Mũi tên ─────────────

function Arrow({
  id,
  move,
  shape,
  tone,
  start,
  dur,
  reduce,
  size,
}: {
  id: string;
  move: Move;
  shape: ArrowShape;
  tone: SideTone;
  start: number;
  dur: number;
  reduce: boolean;
  size: [number, number];
}) {
  // Vẽ từ đuôi tới mũi một lần khi mũi tên vào khung (mỗi lần vào giai đoạn là một lần dựng mới).
  const progress = useMotionValue(reduce ? 1 : 0);
  const timing = useRef({ start, dur });
  useEffect(() => {
    if (reduce) {
      progress.set(1);
      return;
    }
    progress.set(0);
    const a = animate(progress, 1, { duration: timing.current.dur, delay: timing.current.start, ease: DRAW_EASE });
    return () => a.stop();
  }, [reduce, progress]);

  const fill = TONE_FILL[tone];
  const line = TONE_LINE[tone];
  const paper = tone === "giay";
  return (
    <m.g initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.35 } }}>
      <mask id={id} maskUnits="userSpaceOnUse" x={-60} y={-60} width={size[0] + 120} height={size[1] + 120}>
        <m.path
          d={shape.spine}
          fill="none"
          stroke="#fff"
          strokeWidth={shape.revealW}
          strokeLinecap="butt"
          strokeLinejoin="round"
          style={{ pathLength: progress }}
        />
      </mask>
      <g mask={`url(#${id})`}>
        {!move.approx ? (
          <path
            d={shape.body}
            fill={move.kind === "tien" ? fill : line}
            fillOpacity={move.kind === "tien" ? 1 : 0.16}
            stroke={move.kind === "rut" || paper ? line : "none"}
            strokeWidth={1.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : move.kind === "tien" ? (
          <>
            <path
              d={shape.shaft}
              fill="none"
              stroke={line}
              strokeOpacity={paper ? 0.55 : 1}
              strokeWidth={shape.dashW}
              strokeDasharray={shape.dash}
              strokeLinecap="butt"
              strokeLinejoin="round"
            />
            <path
              d={shape.head}
              fill={fill}
              stroke={paper ? line : "none"}
              strokeWidth={1.3}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        ) : (
          <path
            d={shape.body}
            fill={line}
            fillOpacity={0.16}
            stroke={line}
            strokeWidth={1.6}
            strokeDasharray="5 3.5"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </g>
    </m.g>
  );
}

// ───────────── Lớp màn hình: quân, tên đất ─────────────

function useScreenTransform(cam: CamMV, x: MotionValue<number>, y: MotionValue<number>) {
  return useTransform(
    () =>
      `translate(${f2((x.get() - cam.cx.get()) * cam.k.get() + cam.vw.get() / 2)} ${f2((y.get() - cam.cy.get()) * cam.k.get() + cam.vh.get() / 2)})`,
  );
}

/** Quân ra sát mép khung thì mờ dần, không bị cắt nửa ký hiệu. */
function useEdgeFade(cam: CamMV, x: MotionValue<number>, y: MotionValue<number>) {
  return useTransform(() => {
    const sx = (x.get() - cam.cx.get()) * cam.k.get() + cam.vw.get() / 2;
    const sy = (y.get() - cam.cy.get()) * cam.k.get() + cam.vh.get() / 2;
    const d = Math.min(sx, cam.vw.get() - sx, sy, cam.vh.get() - sy);
    return f2(Math.max(0, Math.min(1, (d - 4) / 14)));
  });
}

function UnitMark({
  unit,
  tone,
  pos,
  cam,
  lines,
  font,
  off,
  scale,
  reduce,
  stage,
  mode,
  legs,
  appearAt,
  activeAt,
  doneAt,
}: {
  unit: Unit;
  tone: SideTone;
  pos: Pt;
  cam: CamMV;
  lines: string[];
  font: number;
  off: Pt;
  scale: number;
  reduce: boolean;
  stage: number;
  mode: Mode;
  legs: Leg[] | undefined;
  appearAt: number;
  activeAt: number;
  doneAt: number;
}) {
  // Quân mới vào mà có chặng đi thì hiện ở đầu chặng; còn lại hiện ngay ở vị trí của giai đoạn.
  const ride = !reduce && mode !== "jump" && legs !== undefined && legs.length > 0;
  const enter = ride ? pointAlong(legs[0].track, 0) : pos;
  const mx = useMotionValue(enter[0]);
  const my = useMotionValue(enter[1]);
  const latest = useRef({ pos, legs, mode });
  latest.current = { pos, legs, mode };

  useEffect(() => {
    const { pos: p, legs: L, mode: md } = latest.current;
    if (reduce) {
      mx.set(p[0]);
      my.set(p[1]);
      return;
    }
    const stops: (() => void)[] = [];
    const glide = (to: Pt, o: { duration: number; delay?: number; ease?: typeof CAM_EASE }) => {
      const a = animate(mx, to[0], o);
      const b = animate(my, to[1], o);
      stops.push(() => a.stop(), () => b.stop());
    };
    if (L && L.length > 0 && md !== "jump") {
      // Trượt tới đầu chặng đầu trong lúc khung nhìn lia, rồi đi theo đầu mũi tên từng chặng.
      const s0 = pointAlong(L[0].track, 0);
      if (Math.hypot(mx.get() - s0[0], my.get() - s0[1]) > 0.02) {
        glide(s0, { duration: Math.max(0.25, Math.min(CAM_S, L[0].start)), ease: CAM_EASE });
      }
      let from: Pt = s0;
      L.forEach((leg) => {
        const head = pointAlong(leg.track, 0);
        const bridge = Math.hypot(from[0] - head[0], from[1] - head[1]) > 0.3 ? from : null;
        const a = animate(0, 1, {
          delay: leg.start,
          duration: leg.dur,
          ease: DRAW_EASE,
          onUpdate: (v) => {
            const s = Math.min(leg.stop, Math.max(0, v * leg.track.total - leg.lag));
            let q = pointAlong(leg.track, s);
            // Chặng sau không bắt đầu đúng chỗ chặng trước dừng: nối mềm trong một phần tư đầu chặng.
            if (bridge) {
              const t = Math.min(1, v * 4);
              q = [bridge[0] + (q[0] - bridge[0]) * t, bridge[1] + (q[1] - bridge[1]) * t];
            }
            mx.set(q[0]);
            my.set(q[1]);
          },
        });
        stops.push(() => a.stop());
        from = pointAlong(leg.track, leg.stop);
      });
      const last = L[L.length - 1];
      if (Math.hypot(from[0] - p[0], from[1] - p[1]) > 0.02) glide(p, { duration: 0.3, delay: last.start + last.dur });
    } else {
      glide(p, { duration: CAM_S, ease: CAM_EASE });
    }
    return () => stops.forEach((s) => s());
  }, [stage, reduce, mx, my]);

  const t = useScreenTransform(cam, mx, my);
  const ref = useRef<SVGGElement>(null);
  useAttr(ref, "transform", t);
  const fade = useEdgeFade(cam, mx, my);
  const fadeRef = useRef<SVGGElement>(null);
  useAttr(fadeRef, "opacity", fade);

  const chief = unit.kind === "chu-tuong";
  const color = TONE_LINE[tone];
  const faint = unit.state === "an";
  return (
    <m.g
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.35, delay: reduce ? 0 : appearAt } }}
      exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.3 } }}
    >
      <g ref={fadeRef} opacity={fade.get()}>
        <g ref={ref} transform={t.get()}>
          <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
            {unit.approx && <Footprint kind={unit.kind} tone={tone} />}
            <UnitHalo kind={unit.kind} />
            <UnitShape kind={unit.kind} tone={tone} faint />
            {/* Lớp đậm: mờ đi khi quân đang chờ, đậm lên lúc xuất kích. */}
            <m.g
              initial={false}
              animate={{ opacity: faint ? 0 : 1 }}
              transition={{ duration: reduce ? 0 : 0.45, delay: reduce ? 0 : faint ? 0.2 : activeAt }}
            >
              <UnitShape kind={unit.kind} tone={tone} />
            </m.g>
            {unit.state === "tan" && (
              <m.g initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: doneAt }}>
                <Slash kind={unit.kind} />
              </m.g>
            )}
          </g>
          <m.g initial={false} animate={{ x: off[0], y: off[1] }} transition={{ duration: reduce ? 0 : CAM_S, ease: CAM_EASE }}>
            <text
              fontSize={font}
              fill={color}
              stroke={PAPER}
              strokeWidth={3.2}
              strokeLinejoin="round"
              paintOrder="stroke"
              style={chief ? { fontFamily: '"Hina Mincho", var(--font-body), Georgia, serif' } : undefined}
            >
              {lines.map((ln, i) => (
                <tspan key={i} x={2} y={font * 0.92 + i * font * 1.2}>
                  {ln}
                </tspan>
              ))}
            </text>
          </m.g>
        </g>
      </g>
    </m.g>
  );
}

function PlaceName({
  cam,
  text,
  at,
  kind,
  off,
  visible,
  px,
  reduce,
}: {
  cam: CamMV;
  text: string;
  at: Pt;
  kind: Place["kind"] | "old";
  off: Pt;
  visible: boolean;
  px: number;
  reduce: boolean;
}) {
  const mx = useMotionValue(at[0]);
  const my = useMotionValue(at[1]);
  const t = useScreenTransform(cam, mx, my);
  const ref = useRef<SVGGElement>(null);
  useAttr(ref, "transform", t);
  const water = kind === "song" || kind === "bien";
  return (
    <m.g initial={false} animate={{ opacity: visible ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.4 }}>
      <g ref={ref} transform={t.get()}>
        <m.text
          initial={false}
          animate={{ x: off[0], y: off[1] + px * 0.35 }}
          transition={{ duration: reduce || !visible ? 0 : 0.4 }}
          textAnchor="middle"
          fontSize={kind === "old" ? px - 0.5 : px}
          fontStyle={water || kind === "old" ? "italic" : undefined}
          letterSpacing={kind === "bien" ? "0.18em" : kind === "vung" ? "0.1em" : undefined}
          fill={water || kind === "old" ? WATER_TEXT : INK_SOFT}
          stroke={PAPER}
          strokeWidth={3}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {text}
        </m.text>
      </g>
    </m.g>
  );
}

function ScaleBar({ cam, km, unitM, x, y, big }: { cam: CamMV; km: number; unitM: number; x: number; y: number; big: boolean }) {
  const width = useTransform(() => f2(km * (1000 / unitM) * cam.k.get()));
  const barRef = useRef<SVGRectElement>(null);
  const tickRef = useRef<SVGLineElement>(null);
  useMotionValueEvent(width, "change", (v) => {
    barRef.current?.setAttribute("width", String(v));
    tickRef.current?.setAttribute("x1", String(v));
    tickRef.current?.setAttribute("x2", String(v));
  });
  const wv = width.get();
  const fs = big ? 12.5 : 11.5;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect ref={barRef} x={0} y={-3} width={wv} height={3} fill={INK_SOFT} />
      <line x1={0} y1={-7} x2={0} y2={0} stroke={INK_SOFT} strokeWidth={1} />
      <line ref={tickRef} x1={wv} y1={-7} x2={wv} y2={0} stroke={INK_SOFT} strokeWidth={1} />
      <text x={0} y={-10} fontSize={fs} fill={INK_SOFT} stroke={PAPER} strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">
        {String(km).replace(".", ",")} km
      </text>
    </g>
  );
}

function NorthMark({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0L4.2 11 0 8.6Z" fill={INK_SOFT} />
      <path d="M0 0L-4.2 11 0 8.6Z" fill="none" stroke={INK_SOFT} strokeWidth={0.9} strokeLinejoin="round" />
      <text y={23} textAnchor="middle" fontSize={11} fill={INK_SOFT} stroke={PAPER} strokeWidth={3} paintOrder="stroke">
        Bắc
      </text>
    </g>
  );
}
