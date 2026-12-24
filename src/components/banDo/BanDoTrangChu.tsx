"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { afterLoad } from "@/components/motion/afterLoad";
import { BANDO_KEY, GIU_CHU_MS } from "@/lib/banDo/phien";

export interface BanDoProps {
  /** Bản đồ đang hiện trước mắt người dùng (đã qua chuỗi chữ → bản đồ và nằm trong màn hình). */
  shown: boolean;
}

const XL = "(min-width: 1280px)";

/**
 * Vỏ bản đồ trên trang chủ (Phase 11). Giữ chỗ cố định ngay từ HTML (không xô lệch bố cục), lo chuỗi chữ → bản đồ:
 * intro xong thì đếm GIU_CHU_MS rồi đặt html[data-bando]; CSS làm chữ mờ đi và bản đồ hiện lên ở cột trái (màn ≥ 1280 px).
 * Màn hẹp hơn: bản đồ nằm dưới các thẻ nhân vật, chữ giới thiệu giữ nguyên.
 * Phần bản đồ (dữ liệu nền, vẽ, điều khiển) là gói riêng: màn rộng nạp sau khi trang tải xong; màn hẹp chỉ nạp khi
 * bản đồ vào màn hình, để không tranh băng thông và thời gian chạy với chữ và thẻ nhân vật.
 */
export function BanDoTrangChu({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [Comp, setComp] = useState<ComponentType<BanDoProps> | null>(null);
  const [shown, setShown] = useState(false);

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

    const load = () => {
      if (wantLoad) return;
      wantLoad = true;
      cancelLoad = afterLoad(() => {
        void import("./BanDo").then((m) => setComp(() => m.BanDo));
      });
    };
    const update = () => {
      const mapPhase = html.dataset.bando === "1";
      setShown(inView && (!xl.matches || mapPhase));
      if (xl.matches || near) load();
    };
    // Đếm giờ giữ chữ chỉ khi intro đã xong và phiên chưa xem chuỗi này.
    const maybeStart = () => {
      if (html.dataset.bando === "1" || timer || html.dataset.intro !== "done") return;
      timer = setTimeout(() => {
        try {
          sessionStorage.setItem(BANDO_KEY, "1");
        } catch {}
        html.dataset.bando = "1";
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
    maybeStart();
    update();
    return () => {
      io.disconnect();
      mo.disconnect();
      xl.removeEventListener("change", update);
      clearTimeout(timer);
      cancelLoad?.();
    };
  }, []);

  return (
    <section ref={ref} aria-label="Bản đồ Việt Nam qua các thời kỳ" className={`home-map ban-do-vo ${className}`}>
      {Comp ? <Comp shown={shown} /> : null}
    </section>
  );
}
