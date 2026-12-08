"use client";

import { useEffect } from "react";
import { whenLoaded } from "./afterLoad";
import { bayIntro, dungBay, nap } from "./rong/dieuKhien";

/** Mốc (giây): kịch bản rồng hết ở HET; cả intro phải xong trước TRAN; nạp muộn thì phát nhanh hơn, tối đa NHANH lần. */
const HET = 4.6;
const TRAN = 4.65;
const NHANH = 1.25;

/** Nạp bộ máy rồng. Intro đang chờ thì nạp ngay và cho rồng bay; không thì đợi trang rảnh, để sẵn cho lúc vào trò chuyện. */
export function IntroDragon() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    const troi = () => (performance.now() - ((window as { __introT0?: number }).__introT0 ?? 0)) / 1000;
    if (html.dataset.intro !== "play" || troi() > 1.6) {
      void whenLoaded().then(nap);
      return;
    }
    let cho: ReturnType<typeof setTimeout> | undefined;
    window.addEventListener("dvhk-intro-done", dungBay, { once: true });
    void nap().then((ok) => {
      if (!ok) return;
      const bay = () => {
        if (html.dataset.intro !== "play") return;
        const e = troi();
        const t0 = Math.min(0.88, e);
        const rate = Math.max(1, (HET - t0) / (TRAN - e));
        if (e >= TRAN || rate > NHANH) return; // nạp muộn quá: để intro mờ dần như thường
        bayIntro(t0, rate, (s) => {
          if (s === "first" && html.dataset.intro === "play") html.dataset.intro = "fly";
          if (s === "burn" && html.dataset.intro === "fly") html.dataset.intro = "burn";
          if (s === "end") {
            html.dataset.intro = "done";
            window.removeEventListener("dvhk-intro-done", dungBay);
          }
        });
      };
      cho = setTimeout(bay, Math.max(0, 0.6 - troi()) * 1000);
    });
    return () => clearTimeout(cho);
  }, []);
  return null;
}
