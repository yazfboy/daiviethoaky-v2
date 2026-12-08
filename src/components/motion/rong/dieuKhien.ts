import type { KichThuoc, MayRong, SuKien } from "./mayRong";
import type { Lenh } from "./rong.worker";

/**
 * Điều khiển rồng lửa từ phía trang. Canvas phủ màn hình, không nhận chuột, chỉ hiện trong lúc rồng bay.
 * Vẽ trong Worker (OffscreenCanvas) để lúc React dựng màn chat rồng không khựng; trình duyệt không có thì vẽ ở luồng chính.
 * Không dùng được (không WebGL2, không GPU, tải lỗi): sanSang() = false, nơi gọi dùng mờ dần như trước.
 */
let canvas: HTMLCanvasElement | null = null;
let may: MayRong | null = null;
let khoiDong: Promise<boolean> | null = null;
let nghe: ((s: SuKien) => void) | null = null;

export const sanSang = () => may !== null;

function doKichThuoc(): KichThuoc {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const r = document.querySelector(".intro-logo")?.getBoundingClientRect();
  const logo =
    r && r.width > 0
      ? { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width }
      : { x: w / 2, y: h / 2, s: Math.min(w, h) * 0.86 };
  return { w, h, dpr: window.devicePixelRatio || 1, logo };
}

function taoCanvas() {
  canvas?.remove();
  canvas = document.createElement("canvas");
  canvas.className = "rong-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  return canvas;
}

function bat(on: boolean) {
  canvas?.toggleAttribute("data-on", on);
}

const bao = (s: SuKien) => {
  if (s === "end") bat(false);
  nghe?.(s);
};

function quaWorker(): Promise<MayRong | null> {
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype))
    return Promise.resolve(null);
  return new Promise((resolve) => {
    const w = new Worker(new URL("./rong.worker.ts", import.meta.url), { type: "module" });
    const gui = (m: Lenh, t: Transferable[] = []) => w.postMessage(m, t);
    const hong = () => {
      w.terminate();
      resolve(null);
    };
    w.onerror = hong;
    w.onmessage = ({ data }: MessageEvent<SuKien | "ready" | "fail">) => {
      if (data === "fail") hong();
      else if (data === "ready")
        resolve({
          size: (size) => gui({ k: "size", size }),
          intro: (t0, rate) => gui({ k: "intro", t0, rate }),
          enter: () => gui({ k: "enter" }),
          open: () => gui({ k: "open" }),
          stop: () => gui({ k: "stop" }),
        });
      else bao(data);
    };
    const off = taoCanvas().transferControlToOffscreen();
    gui({ k: "init", canvas: off, size: doKichThuoc() }, [off]);
  });
}

/** Nạp hình và bộ máy (một lần cho cả phiên). */
export function nap(): Promise<boolean> {
  khoiDong ??= (async () => {
    try {
      let m = await quaWorker();
      if (!m) {
        const { taoMayRong } = await import("./mayRong");
        m = await taoMayRong(taoCanvas(), bao);
        m.size(doKichThuoc());
      }
      may = m;
      return true;
    } catch {
      canvas?.remove();
      canvas = null;
      return false;
    }
  })();
  return khoiDong;
}

function hien(f: (s: SuKien) => void) {
  nghe = f;
  may!.size(doKichThuoc());
  bat(true);
}

export function bayIntro(t0: number, rate: number, f: (s: SuKien) => void) {
  hien(f);
  may!.intro(t0, rate);
}
export function bayVao(f: (s: SuKien) => void) {
  hien(f);
  may!.enter();
}
export const moMan = () => may?.open();
export function dungBay() {
  nghe = null;
  may?.stop();
  bat(false);
}
