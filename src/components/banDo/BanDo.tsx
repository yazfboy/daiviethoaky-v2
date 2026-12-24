"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TransitionLink } from "@/components/motion/PageTransition";
import {
  boxKm,
  camOf,
  flyMs,
  lerpCam,
  mucCaNuoc,
  project,
  toScreen,
  viewRect,
  type Cam,
  type Le,
} from "@/lib/banDo/camera";
import { THOI_KY_HIEN } from "@/lib/banDo/hien";
import { HIT, chuBienDao, layoutMap, separate, thayDao, type LayoutOut, type Rect } from "@/lib/banDo/layout";
import nenJson from "@/lib/banDo/nen.json";
import { DUNG_MS, MO_MAN_MS } from "@/lib/banDo/phien";
import type { DiemBanDo, LoaiDiem, NenBanDo, ThoiKy } from "@/lib/banDo/types";
import { CHARACTERS } from "@/lib/characters";
import type { BanDoProps } from "./BanDoTrangChu";
import { LopNen, MAU } from "./lopNen";

const nen = nenJson as unknown as NenBanDo;
const P = nen.proj;
const LIST: ThoiKy[] = THOI_KY_HIEN;

const LOAI_TEN: Record<LoaiDiem, string> = {
  "kinh-do": "kinh đô",
  tran: "trận đánh",
  "dia-danh": "địa danh",
  "su-kien": "sự kiện",
};
const tenNhanVat = (id: string) => CHARACTERS.find((c) => c.id === id)?.name ?? "";

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const m = matchMedia(RM);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useReduced = () =>
  useSyncExternalStore(
    subscribeRM,
    () => matchMedia(RM).matches,
    () => false,
  );

const subscribeVis = (cb: () => void) => {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
};
const usePageVisible = () =>
  useSyncExternalStore(
    subscribeVis,
    () => document.visibilityState === "visible",
    () => true,
  );

/** Đo bề ngang chữ bằng canvas (font của trang), có nhớ đệm. */
function makeMeasure() {
  const ctx = document.createElement("canvas").getContext("2d");
  const body = getComputedStyle(document.body).fontFamily;
  const fonts = { name: `16px "Hina Mincho", serif`, sub: `12.5px ${body}`, fixed: `14px "Hina Mincho", serif` };
  const cache = new Map<string, number>();
  return (text: string, kind: "name" | "sub" | "fixed") => {
    const k = kind + text;
    let w = cache.get(k);
    if (w === undefined) {
      if (ctx) {
        ctx.font = fonts[kind];
        w = Math.ceil(ctx.measureText(text).width) + 2;
      } else w = text.length * (kind === "sub" ? 7 : 9);
      cache.set(k, w);
    }
    return w;
  };
}

/** Dòng phụ dưới tên điểm: năm, bỏ nếu tên đã có năm (vd "Sông Bạch Đằng, 938"). */
export const phu = (d: DiemBanDo) => (d.ten.includes(d.nam) ? "" : d.nam);

interface Khuon {
  W: number;
  H: number;
  le: Le;
  /** Thẻ nhân vật và các khối chữ của trang (tính từ góc vùng đặt điểm): tên biển, đảo không đặt lên đó. */
  chan: Rect[];
  /** Dãy thẻ nhân vật. */
  the: Rect | null;
  /** Mặt nạ làm nền dịu xuống sau các khối chữ. */
  diu: string;
}

/** Vị trí trong trang theo bố cục (không tính transform của hiệu ứng chuyển trang). */
function viTri(el: HTMLElement): [number, number] {
  let x = 0;
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return [x, y];
}

const sameCam = (a: Cam, b: Cam) => Math.abs(a.cx - b.cx) < 0.05 && Math.abs(a.cy - b.cy) < 0.05 && Math.abs(a.w - b.w) < 0.05;

/** Thứ tự đặt tên: điểm gắn nhân vật trước, rồi kinh đô, trận đánh, còn lại. */
const order = (d: DiemBanDo) => (d.nhanVat ? 0 : d.loai === "kinh-do" ? 1 : d.loai === "tran" ? 2 : 3);

export function BanDo({ shown }: BanDoProps) {
  const reduce = useReduced();
  const pageVisible = usePageVisible();
  const N = LIST.length;

  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia(RM).matches);
  const [hoverMap, setHoverMap] = useState(false);
  const [focusMap, setFocusMap] = useState(false);
  const [touchMap, setTouchMap] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [size, setSize] = useState<Khuon | null>(null);
  const [live, setLive] = useState<Cam | null>(null);
  const [flying, setFlying] = useState(false);
  const [moMan, setMoMan] = useState(false);
  const [msg, setMsg] = useState("");

  const areaRef = useRef<HTMLDivElement>(null);
  const canhRef = useRef<HTMLDivElement>(null);
  const nenRef = useRef<LopNen | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const markRefs = useRef(new Map<string, HTMLButtonElement>());
  /** Thẻ đang mở được mở bằng bàn phím (Enter, Space) hay bằng chuột, chạm. */
  const moBangPhimRef = useRef(false);
  /** Focus đang nằm trên điểm do vừa đóng thẻ mở bằng chuột: đưa chuột ra ngoài thì bỏ focus ấy, bấm phím thì giữ. */
  const choChuotRef = useRef(false);
  const liveRef = useRef<Cam | null>(null);
  const rafRef = useRef(0);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const measureRef = useRef<ReturnType<typeof makeMeasure> | null>(null);

  const tk = LIST[idx];

  // Cỡ vùng đặt điểm, và lề nền trải ra quanh nó: màn rộng thì nền phủ hết trang (nằm dưới các thẻ), màn hẹp thì
  // phủ hết bề ngang từ phần của bản đồ tới cuối trang.
  useEffect(() => {
    const el = areaRef.current;
    const page = el?.closest("main");
    const box = el?.closest<HTMLElement>(".ban-do-vo");
    if (!el || !page || !box) return;
    const xl = matchMedia("(min-width: 1280px)");
    const measure = () => {
      const [x, y] = viTri(el);
      const W = el.offsetWidth;
      const H = el.offsetHeight;
      if (!W || !H) return;
      const [px, py] = viTri(page);
      const [, hy] = viTri(xl.matches ? page : box);
      // Dôi 1 px mỗi phía cho khỏi hở mép do làm tròn; <main> cắt phần dôi nên trang không mọc thanh cuộn.
      const le = { l: x - px + 1, t: y - hy + 1, r: px + page.offsetWidth - x - W + 1, b: py + page.offsetHeight - y - H + 1 };
      const khoi = (es: Iterable<Element>): Rect => {
        const r: Rect = [Infinity, Infinity, -Infinity, -Infinity];
        for (const e of es as Iterable<HTMLElement>) {
          const [ex, ey] = viTri(e);
          r[0] = Math.min(r[0], ex - x);
          r[1] = Math.min(r[1], ey - y);
          r[2] = Math.max(r[2], ex - x + e.offsetWidth);
          r[3] = Math.max(r[3], ey - y + e.offsetHeight);
        }
        return r;
      };
      const dau = khoi(box.querySelectorAll(".ban-do-dau, .ban-do-tomtat"));
      const nut = khoi(box.querySelectorAll(".ban-do-dieu-khien, .ban-do-chu-giai"));
      const chanTrang = [...page.querySelectorAll("footer > div > *")].map((e) => khoi([e]));
      const dayThe = page.querySelector("nav.screen-fold");
      const the = dayThe ? khoi([dayThe]) : null;
      const chan = [dau, nut, ...chanTrang, ...(the ? [the] : [])].filter((r) => r[2] > r[0]);
      // Sau khối chữ, nền dịu xuống theo hình bầu dục mềm: nét bờ biển, biên giới không lấn át chữ.
      const bau = ([a, b, c, d]: Rect, dam: number) =>
        `radial-gradient(ellipse ${Math.round((c - a) * 0.66 + 50)}px ${Math.round((d - b) * 0.75 + 46)}px at ` +
        `${Math.round((a + c) / 2 + le.l)}px ${Math.round((b + d) / 2 + le.t)}px, rgba(0,0,0,${dam}) 62%, #000)`;
      const diu = [bau(dau, 0.5), bau(nut, 0.2), ...chanTrang.filter((r) => r[2] - r[0] > 80).map((r) => bau(r, 0.25))].join(", ");
      const moi: Khuon = { W, H, le, chan, the, diu };
      setSize((s) => (s && JSON.stringify(s) === JSON.stringify(moi) ? s : moi));
    };
    const ro = new ResizeObserver(measure);
    for (const e of [el, page, box]) ro.observe(e);
    return () => ro.disconnect();
  }, []);

  // Mở màn: khung cả nước giữ một nhịp rồi mới lia vào thời kỳ đầu. Giảm chuyển động thì vào thẳng.
  useEffect(() => {
    if (moMan || !shown) return;
    if (reduce) {
      setMoMan(true);
      return;
    }
    const t = setTimeout(() => setMoMan(true), MO_MAN_MS);
    return () => clearTimeout(t);
  }, [shown, reduce, moMan]);

  const aspect = size ? size.W / size.H : 1;
  const target = useMemo(() => (size ? camOf(P, moMan ? tk.khung : "toan-quoc", aspect) : null), [size, moMan, tk, aspect]);
  const caNuoc = live ? mucCaNuoc(P, live, aspect) : true;

  // Lớp nền (canvas): dựng một lần, đổi cỡ thì vẽ lại.
  useLayoutEffect(() => {
    if (!canhRef.current) return;
    const nenVe = new LopNen(canhRef.current, nen);
    nenRef.current = nenVe;
    return () => {
      nenRef.current = null;
      nenVe.huy();
    };
  }, []);
  useLayoutEffect(() => {
    if (!size || !nenRef.current) return;
    nenRef.current.coGian(size.W, size.H, size.le);
    liveRef.current = null;
  }, [size]);

  // Lia tới khung đích: lúc lia chỉ dời tấm nền đã vẽ, tới nơi mới vẽ tấm nét.
  useLayoutEffect(() => {
    const nenVe = nenRef.current;
    if (!target || !size || !nenVe) return;
    cancelAnimationFrame(rafRef.current);
    const from = liveRef.current;
    if (from && sameCam(from, target)) return;
    if (!from || reduce || !shown) {
      liveRef.current = target;
      nenVe.hien(target);
      setLive(target);
      setFlying(false);
      return;
    }
    nenVe.batDau(from, target);
    setFlying(true);
    const ms = flyMs(from, target);
    let t0 = 0;
    const step = (now: number) => {
      // Tính giờ từ khung hình đầu sau khi vẽ xong tấm phủ, để lần vẽ đó không ăn mất đoạn đầu.
      t0 ||= now;
      const t = Math.min(1, (now - t0) / ms);
      const c = t >= 1 ? target : lerpCam(from, target, t);
      liveRef.current = c;
      setLive(c);
      if (t >= 1) {
        nenVe.toiNoi(target);
        setFlying(false);
        return;
      }
      nenVe.dat(c, t);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, size, reduce, shown]);

  // Giảm chuyển động: không tự chạy. Người dùng tự bấm "Tiếp tục" thì vẫn chuyển thời kỳ (nhảy thẳng, không hoạt ảnh),
  // để chữ trên nút luôn đúng với việc bản đồ đang làm.
  useEffect(() => {
    if (reduce) setPlaying(false);
  }, [reduce]);

  // Tự chuyển thời kỳ.
  const running =
    shown && moMan && playing && pageVisible && !hoverMap && !focusMap && !touchMap && openId === null && N > 1;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % N), DUNG_MS);
    return () => clearTimeout(t);
  }, [running, idx, N]);

  // Thẻ nhân vật bên phải sáng lên theo thời kỳ.
  useEffect(() => {
    const html = document.documentElement;
    if (shown && moMan && tk.nhanVat) html.dataset.sang = tk.nhanVat;
    else delete html.dataset.sang;
  }, [shown, moMan, tk]);
  useEffect(() => () => void delete document.documentElement.dataset.sang, []);

  // Dải mốc dài hơn khung thì cuộn ngang tới mốc đang xem (chỉ cuộn dải, không đụng tới cuộn trang).
  useEffect(() => {
    const rail = railRef.current;
    const li = rail?.children[idx] as HTMLElement | undefined;
    if (!rail || !li) return;
    const left = li.offsetLeft - rail.offsetLeft - (rail.clientWidth - li.offsetWidth) / 2;
    rail.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [idx, reduce]);

  const go = useCallback(
    (i: number) => {
      const j = (i + N) % N;
      setIdx(j);
      setPlaying(false);
      setOpenId(null);
      setMoMan(true);
      setMsg(`${LIST[j].ten}, ${LIST[j].khoang}`);
    },
    [N],
  );

  // Thẻ điểm: đóng bằng Esc hoặc bấm ra ngoài.
  // Đóng bằng phím thì trả focus về điểm; focus còn ở đó thì bản đồ tạm ngưng, không đổi thời kỳ làm mất chỗ đang đứng.
  const closeCard = useCallback((refocus: boolean, bangPhim = false) => {
    setOpenId((id) => {
      if (id && refocus)
        requestAnimationFrame(() => {
          markRefs.current.get(id)?.focus();
          choChuotRef.current = !moBangPhimRef.current && !bangPhim;
        });
      return null;
    });
  }, []);
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!choChuotRef.current || e.pointerType !== "mouse" || !(e.movementX || e.movementY)) return;
      const area = areaRef.current;
      if (!area || area.contains(e.target as Node)) return;
      choChuotRef.current = false;
      if (area.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    };
    const onKey = () => {
      choChuotRef.current = false;
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("keydown", onKey, true);
    };
  }, []);
  useEffect(() => {
    if (!openId) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCard(true);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || cardRef.current?.contains(t) || t.closest("[data-diem]")) return;
      closeCard(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [openId, closeCard]);
  useEffect(() => setOpenId(null), [idx]);
  // Nút đang giữ focus (nút đóng thẻ, điểm của thời kỳ cũ) có thể bị gỡ khỏi trang, khi đó trình duyệt không báo blur.
  // Nên mỗi lần mở, đóng thẻ hay đổi thời kỳ thì đọc lại focus thật, nếu không bản đồ sẽ kẹt ở trạng thái tạm ngưng.
  useEffect(() => {
    const a = document.activeElement;
    setFocusMap(!!a && !!areaRef.current?.contains(a) && a.matches(":focus-visible"));
  }, [openId, idx]);

  // Bố cục điểm và chữ cố định ở khung hiện tại.
  const W = size?.W ?? 0;
  const H = size?.H ?? 0;
  const diem = useMemo(() => [...tk.diem].sort((a, b) => order(a) - order(b)), [tk]);
  const locW = Math.round(Math.min(W * 0.2, 96));
  const locH = Math.round(locW * DINH_VI_TI_LE);
  // Góc trái: phía ấy là đất liền nước bạn, không che quần đảo hay tên trên biển.
  const locRect: Rect = [0, H - 8 - locH, locW, H - 8];

  const layout: LayoutOut | null = useMemo(() => {
    if (!live || !W || !H) return null;
    // Mở màn (khung cả nước giữ một nhịp): chưa hiện điểm của thời kỳ.
    const pts = (moMan ? diem : []).map((d) => {
      const [x, y] = toScreen(live, W, H, project(P, d.toaDo));
      return { id: d.id, x, y, name: d.ten, sub: phu(d) };
    });
    measureRef.current ??= makeMeasure();
    const le = size!.le;
    const trang: Rect = [-le.l, -le.t, W + le.r, H + le.b];
    const the = size!.the;
    const fixed = chuBienDao(P, live, W, H, caNuoc, trang, (id) => thayDao(id === "hoang-sa" ? nen.hoangSa : nen.truongSa, live, W, H, trang, the));
    const blocked: Rect[] = caNuoc ? size!.chan : [locRect, ...size!.chan];
    if (flying) {
      // Đang lia: dời nút theo bản đồ, chưa đặt tên điểm; còn thấy trọn đất nước thì tên biển, đảo vẫn hiện.
      const sep = separate(pts, W, H);
      return {
        points: pts.map((p, i) => ({ id: p.id, x: p.x, y: p.y, bx: sep[i].bx, by: sep[i].by, leader: false, label: null })),
        fixed: layoutMap([], fixed, W, H, blocked, measureRef.current, trang).fixed,
      };
    }
    return layoutMap(pts, fixed, W, H, blocked, measureRef.current, trang);
    // locRect suy từ W, H
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, size, diem, flying, caNuoc, moMan]);

  const open = openId ? diem.find((d) => d.id === openId) ?? null : null;

  const onAreaPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    setTouchMap(true);
    clearTimeout(touchTimer.current);
    touchTimer.current = setTimeout(() => setTouchMap(false), 6000);
  };
  useEffect(() => () => clearTimeout(touchTimer.current), []);

  return (
    <div className="ban-do" data-shown={shown ? "" : undefined}>
      <header className="ban-do-dau">
        <div className="min-w-0 flex-1">
          {/* Mọi thời kỳ chồng cùng một ô lưới, chỉ hiện thời kỳ đang xem: ô cao bằng tên dài nhất, không xô bản đồ. */}
          <div className="ban-do-chong">
            {LIST.map((t, i) => (
              <div key={t.id} aria-hidden={i !== idx} data-on={i === idx ? "" : undefined}>
                <h2 className="font-display text-[1.3rem] leading-tight text-quy sm:text-[1.45rem]">{t.ten}</h2>
                <p className="text-[13.5px] text-cream-muted">{t.khoang}</p>
              </div>
            ))}
          </div>
        </div>
      </header>
      <div className="ban-do-chong ban-do-tomtat">
        {LIST.map((t, i) => (
          <p key={t.id} aria-hidden={i !== idx} data-on={i === idx ? "" : undefined}>
            {t.tomTat}
          </p>
        ))}
      </div>

      <div
        ref={areaRef}
        className="ban-do-vung"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHoverMap(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHoverMap(false)}
        onPointerDown={onAreaPointerDown}
        onFocus={(e) => {
          if ((e.target as Element).matches(":focus-visible")) setFocusMap(true);
        }}
        onBlur={(e) => {
          if (!areaRef.current?.contains(e.relatedTarget as Node | null)) setFocusMap(false);
        }}
      >
        {/* Bản đồ là nền của trang: trải ra ngoài vùng đặt điểm, nằm dưới mọi thứ khác. */}
        <div
          className="ban-do-canh"
          role="img"
          aria-label={`Bản đồ Việt Nam ngày nay, thời kỳ ${tk.ten}`}
          style={size ? { left: -size.le.l, top: -size.le.t, right: -size.le.r, bottom: -size.le.b } : { display: "none" }}
        >
          <div ref={canhRef} className="ban-do-lop" style={size ? { maskImage: size.diu, maskComposite: "intersect" } : undefined} />
        </div>

        {layout ? (
          <>
            <svg className="ban-do-dan" width={W} height={H} aria-hidden>
              {layout.points
                .filter((p) => p.leader)
                .map((p) => (
                  <g key={p.id}>
                    <line x1={p.x} y1={p.y} x2={p.bx} y2={p.by} stroke="#e6c88a" strokeWidth="1" strokeDasharray="2 2" />
                    <circle cx={p.x} cy={p.y} r="2.2" fill="#e6c88a" />
                  </g>
                ))}
            </svg>
            {layout.fixed.map((f) => (
              <span
                key={f.id}
                className="ban-do-chu-co-dinh"
                style={{ transform: `translate(${(f.x - f.w / 2).toFixed(1)}px, ${(f.y - 9).toFixed(1)}px)`, width: f.w }}
              >
                {f.text}
              </span>
            ))}
            {layout.points.map((p) => {
              const d = diem.find((x) => x.id === p.id)!;
              const lb = p.label;
              return (
                <div key={p.id}>
                  <button
                    type="button"
                    data-diem=""
                    ref={(el) => {
                      if (el) markRefs.current.set(p.id, el);
                      else markRefs.current.delete(p.id);
                    }}
                    className="ban-do-diem"
                    style={{ transform: `translate(${(p.bx - HIT / 2).toFixed(1)}px, ${(p.by - HIT / 2).toFixed(1)}px)` }}
                    aria-label={[d.ten, phu(d), LOAI_TEN[d.loai], d.ganDung ? "vị trí gần đúng" : ""].filter(Boolean).join(", ")}
                    aria-expanded={openId === d.id}
                    onClick={(e) => {
                      moBangPhimRef.current = e.detail === 0;
                      setOpenId((id) => (id === d.id ? null : d.id));
                    }}
                  >
                    <KyHieu loai={d.loai} ganDung={d.ganDung} nhanVat={!!d.nhanVat} />
                  </button>
                  {lb ? (
                    <span
                      aria-hidden
                      className="ban-do-ten"
                      data-side={lb.side}
                      style={{ transform: `translate(${lb.x.toFixed(1)}px, ${lb.y.toFixed(1)}px)`, width: lb.w }}
                    >
                      <span className="ban-do-ten-chinh">{d.ten}</span>
                      {lb.showSub ? <span className="ban-do-ten-phu">{phu(d)}</span> : null}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </>
        ) : null}

        {size && live && !caNuoc ? <ODinhVi rect={locRect} view={live} aspect={size.W / size.H} /> : null}

        {open ? (
          <div ref={cardRef} className="ban-do-the" role="dialog" aria-labelledby="ban-do-the-ten">
            <button
              ref={closeRef}
              type="button"
              className="ban-do-dong"
              aria-label="Đóng thẻ"
              title="Đóng (Esc)"
              onClick={(e) => closeCard(true, e.detail === 0)}
            >
              <svg viewBox="0 0 20 20" aria-hidden focusable="false" className="h-4 w-4">
                <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <h3 id="ban-do-the-ten" className="pr-10 font-display text-[1.25rem] leading-tight text-quy">
              {open.ten}
            </h3>
            <p className="mt-1 text-[13.5px] text-cream-muted">
              {open.nam} · nay là {open.tenNay}
              {open.ganDung ? " · vị trí gần đúng" : ""}
            </p>
            <p className="mt-2 text-[14.5px] leading-relaxed text-cream">{open.moTa}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-cream-muted">Nguồn: {open.nguon}</p>
            {open.nhanVat ? (
              <TransitionLink href={`/tro-chuyen/${open.nhanVat}`} className="ban-do-tro-chuyen">
                Trò chuyện với {tenNhanVat(open.nhanVat)}
              </TransitionLink>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="ban-do-dieu-khien">
        <div className="flex items-center">
          <button type="button" className="ban-do-nut" onClick={() => go(idx - 1)} aria-label="Thời kỳ trước" title="Thời kỳ trước">
            <svg viewBox="0 0 20 20" aria-hidden focusable="false" className="h-4 w-4">
              <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            className="ban-do-nut ban-do-nut-chu"
            onClick={() => {
              setPlaying((p) => !p);
              setMoMan(true);
            }}
            aria-pressed={!playing}
          >
            {playing ? (
              <svg viewBox="0 0 20 20" aria-hidden focusable="false" className="h-4 w-4">
                <path d="M7 5v10M13 5v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" aria-hidden focusable="false" className="h-4 w-4">
                <path d="M7 4.8v10.4L15.5 10z" fill="currentColor" />
              </svg>
            )}
            <span>{playing ? "Tạm dừng" : "Tiếp tục"}</span>
          </button>
          <button type="button" className="ban-do-nut" onClick={() => go(idx + 1)} aria-label="Thời kỳ sau" title="Thời kỳ sau">
            <svg viewBox="0 0 20 20" aria-hidden focusable="false" className="h-4 w-4">
              <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <ol ref={railRef} className="ban-do-moc" aria-label="Dải mốc thời gian">
          {LIST.map((t, i) => (
            <li key={t.id}>
              <button
                type="button"
                className="ban-do-moc-nut"
                aria-label={`${t.ten}, ${t.khoang}`}
                aria-current={i === idx ? "step" : undefined}
                title={`${t.tenNgan} (${t.khoang})`}
                onClick={() => go(i)}
              >
                <span className="ban-do-moc-cham" aria-hidden />
                <span className="ban-do-moc-ten" aria-hidden>
                  {t.tenNgan}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="ban-do-chu-giai">
        Nền là lãnh thổ Việt Nam ngày nay, không phải cương vực thời ấy. Vòng nét đứt: vị trí gần đúng. Dữ liệu nền: Natural
        Earth (công vực); độ cao: AWS Terrain Tiles.
      </p>
      <p className="sr-only" aria-live="polite">
        {msg}
      </p>
    </div>
  );
}

function KyHieu({ loai, ganDung, nhanVat }: { loai: LoaiDiem; ganDung: boolean; nhanVat: boolean }) {
  return (
    <svg viewBox="-13 -13 26 26" className="ban-do-ky-hieu" aria-hidden focusable="false">
      {ganDung ? <circle r="11.5" fill="none" stroke="#efe4cc" strokeWidth="1.1" strokeDasharray="2.4 2" /> : null}
      {nhanVat ? <circle r={ganDung ? 9.2 : 10.5} fill="none" stroke="#e6c88a" strokeWidth="1.7" /> : null}
      {loai === "kinh-do" ? (
        <>
          <rect x="-6" y="-6" width="12" height="12" fill="#f6eedd" stroke="#9b2c1f" strokeWidth="2" />
          <rect x="-2.6" y="-2.6" width="5.2" height="5.2" fill="#9b2c1f" />
        </>
      ) : loai === "tran" ? (
        <>
          <circle r="6.6" fill="#f6eedd" />
          <path d="M-4.6-4.6 4.6 4.6M4.6-4.6-4.6 4.6" stroke="#9b2c1f" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle r="5.6" fill="#f6eedd" stroke="#9b2c1f" strokeWidth="2.6" />
        </>
      )}
    </svg>
  );
}

/** Khung ô định vị: cả nước và hai quần đảo. */
const DINH_VI: [number, number, number, number] = [102.1, 7.2, 116.4, 23.45];
const [dvx0, dvy0, dvx1, dvy1] = boxKm(P, DINH_VI);
const DINH_VI_TI_LE = (dvy1 - dvy0) / (dvx1 - dvx0);

/** Ô định vị: cả nước, hai quần đảo và khung đang xem (khung vùng). */
function ODinhVi({ rect, view, aspect }: { rect: Rect; view: Cam; aspect: number }) {
  const v = viewRect(view, aspect);
  const w = rect[2] - rect[0];
  const r = (2 * (dvx1 - dvx0)) / w;
  return (
    <div className="ban-do-o-phu ban-do-dinh-vi" style={{ left: rect[0], top: rect[1], width: w, height: rect[3] - rect[1] }} aria-hidden>
      <svg viewBox={`${dvx0} ${dvy0} ${dvx1 - dvx0} ${dvy1 - dvy0}`} preserveAspectRatio="xMidYMid meet" focusable="false">
        <rect x={dvx0} y={dvy0} width={dvx1 - dvx0} height={dvy1 - dvy0} fill={MAU.then} />
        <path d={nen.vn} fill={MAU.dat} stroke={MAU.bo} strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
        <g fill={MAU.dao}>
          {[...nen.hoangSa, ...nen.truongSa].map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r={r} />
          ))}
        </g>
        <rect
          x={v[0]}
          y={v[1]}
          width={v[2] - v[0]}
          height={v[3] - v[1]}
          fill="none"
          stroke="#e6c88a"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
