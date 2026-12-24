"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { afterLoad } from "@/components/motion/afterLoad";
import { BANDO_KEY, GIU_CHU_MS } from "@/lib/banDo/phien";

export interface BanDoProps {
  /** Bản đồ đang hiện trước mắt người dùng (đã qua chuỗi chữ → bản đồ và nằm trong màn hình). */
  shown: boolean;
}

const XL = "(min-width: 1280px)";

const daXem = () => {
  try {
    return !!sessionStorage.getItem(BANDO_KEY);
  } catch {
    return true;
  }
};

/**
 * Vỏ bản đồ trên trang chủ (Phase 11). Giữ chỗ cố định ngay từ HTML (không xô lệch bố cục), lo chuỗi chữ → bản đồ:
 * intro xong thì đếm GIU_CHU_MS rồi đặt html[data-bando]; CSS làm chữ mờ đi và bản đồ hiện lên ở cột trái (màn ≥ 1280 px).
 * Chữ chỉ nhường chỗ khi bản đồ đã tải xong: mạng chậm hay tải lỗi thì chữ giới thiệu ở lại (hoặc hiện lại), và tự tải
 * lại sau vài giây hoặc ngay khi có mạng.
 * Màn hẹp hơn: bản đồ nằm dưới các thẻ nhân vật, chữ giới thiệu giữ nguyên.
 * Phần bản đồ (dữ liệu nền, vẽ, điều khiển) là gói riêng: màn rộng nạp sau khi trang tải xong; màn hẹp chỉ nạp khi
 * bản đồ vào màn hình, để không tranh băng thông và thời gian chạy với chữ và thẻ nhân vật.
 */
export function BanDoTrangChu({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [Comp, setComp] = useState<ComponentType<BanDoProps> | null>(null);
  const [shown, setShown] = useState(false);
  const [loi, setLoi] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const html = document.documentElement;
    const xl = matchMedia(XL);
    let inView = false;
    let near = false;
    let wantLoad = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelLoad: (() => void) | undefined;
    let cho: ReturnType<typeof setTimeout> | undefined;
    let lan = 0;
    let daTai = false;
    let dangTai = false;
    let song = true;
    /** Chữ đã giữ đủ lâu, hoặc phiên này không cần chuỗi chữ nữa. */
    let hetChu = html.dataset.bando === "1" || daXem();

    const nhuongCho = () => {
      if (!hetChu || !daTai || html.dataset.bando === "1") return;
      try {
        sessionStorage.setItem(BANDO_KEY, "1");
      } catch {}
      html.dataset.bando = "1";
    };
    const hienLaiChu = () => {
      if (!daTai) delete html.dataset.bando;
    };
    const tai = () => {
      if (!song || daTai || dangTai) return;
      clearTimeout(cho);
      dangTai = true;
      import("./BanDo").then(
        (m) => {
          dangTai = false;
          if (!song) return;
          daTai = true;
          setLoi(false);
          setComp(() => m.BanDo);
          nhuongCho();
        },
        () => {
          dangTai = false;
          if (!song) return;
          setLoi(true);
          hienLaiChu();
          cho = setTimeout(tai, Math.min(30000, 2000 * 2 ** lan++));
        },
      );
    };
    // Tải lại trang trong phiên: chữ đang ẩn sẵn, bản đồ chưa kịp tới sau 2,5 s thì cho chữ hiện lại.
    const cham = setTimeout(hienLaiChu, 2500);

    const load = () => {
      if (wantLoad) return;
      wantLoad = true;
      cancelLoad = afterLoad(tai);
    };
    const update = () => {
      const mapPhase = html.dataset.bando === "1";
      setShown(inView && (!xl.matches || mapPhase));
      if (xl.matches || near) load();
    };
    // Đếm giờ giữ chữ chỉ khi intro đã xong và phiên chưa xem chuỗi này.
    const maybeStart = () => {
      if (hetChu || timer || html.dataset.intro !== "done") return;
      timer = setTimeout(() => {
        hetChu = true;
        nhuongCho();
      }, GIU_CHU_MS);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          inView = e.isIntersecting && e.intersectionRatio > 0;
          if (e.isIntersecting) near = true;
        }
        update();
      },
      { threshold: [0, 0.01] },
    );
    io.observe(el);
    const mo = new MutationObserver(() => {
      maybeStart();
      update();
    });
    mo.observe(html, { attributes: true, attributeFilter: ["data-bando", "data-intro"] });
    xl.addEventListener("change", update);
    const coMang = () => wantLoad && tai();
    window.addEventListener("online", coMang);
    maybeStart();
    update();
    return () => {
      song = false;
      clearTimeout(cho);
      clearTimeout(cham);
      window.removeEventListener("online", coMang);
      io.disconnect();
      mo.disconnect();
      xl.removeEventListener("change", update);
      clearTimeout(timer);
      cancelLoad?.();
    };
  }, []);

  return (
    <section ref={ref} aria-label="Bản đồ Việt Nam qua các thời kỳ" className={`home-map ban-do-vo ${className}`}>
      {Comp ? <Comp shown={shown} /> : loi ? <p className="ban-do-loi">Chưa tải được bản đồ, trang đang thử lại.</p> : null}
    </section>
  );
}
