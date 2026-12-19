"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LazyMotion, MotionConfig, m, useReducedMotion } from "motion/react";
import { whenLoaded } from "./afterLoad";
import { bayVao, moMan, sanSang } from "./rong/dieuKhien";
import { gatedHref } from "@/lib/client/account";
import { fadeOutEnterSfx, playEnterSfx, stopEnterSfx, warmSfxBuffers } from "@/lib/client/sfxPlayer";
import { DrumBackdrop } from "./DrumBackdrop";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
} from "react";

/**
 * Gói hiệu ứng DOM của Motion (~50 KB) chỉ được tải sau khi trang tải xong, không nằm trong gói JS đầu trang.
 * Trước lúc đó các phần tử m.* hiện ở trạng thái cuối, không chuyển động (không ảnh hưởng chức năng).
 */
const loadFeatures = () =>
  whenLoaded()
    .then(() => import("./motionFeatures"))
    .then((mod) => mod.default);

export type Scene = "hero" | "chat";
export const sceneOf = (path: string): Scene => (path === "/" ? "hero" : "chat");

interface TransitionState {
  /** Cảnh mà nền trống đang hướng tới (đổi ngay khi bấm, trước khi trang mới tải xong). */
  scene: Scene;
  navigate: (href: string) => void;
}

const Ctx = createContext<TransitionState>({ scene: "hero", navigate: () => {} });
export const usePageTransition = () => useContext(Ctx);

const EXIT_S = 0.28;

/** Lần tải trang đầu tiên không chạy hiệu ứng hiện lên: nội dung phải thấy ngay từ HTML, không chờ JS. */
let firstPaintDone = false;

/**
 * Chuyển trang hai chiều: trang cũ lui đi (mờ + trượt nhẹ theo hướng đi), xong mới đổi route;
 * trang mới hiện lên theo hướng ngược lại. Nút Back của trình duyệt chỉ có pha hiện lên.
 * Từ màn chính vào trò chuyện (Phase 9): rồng bay quét qua, lửa phủ kín màn hình rồi mới đổi route, màn chat dựng xong thì
 * lửa cháy lộ ra (tổng tối đa 1,2 s). Rồng chưa nạp xong hoặc máy không có GPU thì dùng kiểu mờ + trượt ở trên.
 * Giảm chuyển động: đổi trang tức thì.
 * Phase 12: trang cần đăng nhập mà máy chưa đăng nhập thì đi thẳng sang trang đăng nhập (mờ + trượt, không rồng);
 * rồng chỉ bay khi vào màn trò chuyện. `chrome` (thanh trên cùng) vẽ ngoài khối chuyển trang nên đứng yên khi đổi trang.
 */
export function PageTransitionProvider({ children, chrome }: { children: React.ReactNode; chrome?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [pending, setPending] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  /** Đang chuyển cảnh bằng rồng: trang cũ và trang mới đứng yên, lửa lo phần che. */
  const [dragon, setDragon] = useState(false);
  const dragonRef = useRef(false);

  useEffect(() => {
    firstPaintDone = true;
  }, []);

  // Route đã đổi xong: bỏ trạng thái "đang rời trang".
  useEffect(() => {
    pendingRef.current = null;
    setPending(null);
    // Màn chat đã dựng: đợi trình duyệt vẽ xong một khung rồi mới cho lửa cháy lộ ra và hạ dần tiếng rồng/lửa.
    if (dragonRef.current) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          moMan();
          fadeOutEnterSfx(0.32);
        }),
      );
    }
  }, [pathname]);

  // Phòng khi route không đổi (lỗi mạng...): sau 4 s hiện lại trang hiện tại.
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      pendingRef.current = null;
      setPending(null);
      if (dragonRef.current) {
        moMan();
        fadeOutEnterSfx(0.32);
      }
    }, 4000);
    return () => clearTimeout(t);
  }, [pending]);

  const navigate = useCallback(
    (rawHref: string) => {
      const href = gatedHref(rawHref);
      if (href === pathname || pendingRef.current) return;
      if (reduce) {
        router.push(href);
        return;
      }
      pendingRef.current = href;
      if (sceneOf(pathname) === "hero" && href.startsWith("/tro-chuyen/") && sanSang()) {
        const html = document.documentElement;
        playEnterSfx();
        bayVao((s) => {
          if (s === "covered") {
            dragonRef.current = true;
            html.dataset.rong = "1";
            setDragon(true);
            setPending(href);
            router.push(href);
          } else if (s === "end") {
            dragonRef.current = false;
            delete html.dataset.rong;
            setDragon(false);
            stopEnterSfx();
          }
        });
        return;
      }
      setPending(href);
      setTimeout(() => router.push(href), EXIT_S * 1000);
    },
    [pathname, reduce, router],
  );

  const leaving = pending !== null && pending !== pathname && !reduce && !dragon;
  const scene = sceneOf(pending ?? pathname);
  // Hướng đi: vào màn chat là "tiến" (trang cũ lui lên, trang mới từ dưới lên), về trang chủ là "lùi".
  const forward = sceneOf(pending ?? pathname) === "chat";
  const value = useMemo(() => ({ scene, navigate }), [scene, navigate]);

  return (
    <Ctx.Provider value={value}>
      <DrumBackdrop />
      {chrome}
      <LazyMotion features={loadFeatures} strict>
        <MotionConfig reducedMotion="user">
          <m.div
            key={pathname}
            className="page-root flex min-h-[calc(100dvh-var(--topbar-h))] flex-col"
            initial={reduce || dragon || !firstPaintDone ? false : { opacity: 0, y: forward ? 18 : -14, scale: forward ? 1 : 0.985 }}
            animate={
              leaving
                ? { opacity: 0, y: forward ? -14 : 18, transition: { duration: EXIT_S, ease: [0.4, 0, 1, 1] } }
                : { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: [0.22, 0.7, 0.2, 1] } }
            }
          >
            {children}
          </m.div>
        </MotionConfig>
      </LazyMotion>
    </Ctx.Provider>
  );
}

type LinkProps = ComponentProps<typeof Link>;

/** Link chạy hiệu ứng rời trang trước khi đổi route. Mở tab mới, Ctrl/Cmd + bấm... vẫn như link thường. */
export function TransitionLink({
  href,
  onClick,
  onPointerEnter,
  onTouchStart,
  onFocus,
  ...rest
}: LinkProps & { href: string }) {
  const { navigate, scene } = usePageTransition();
  const warm = () => {
    if (scene === "hero" && href.startsWith("/tro-chuyen/")) warmSfxBuffers();
  };
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return (
    <Link
      href={href}
      onClick={handle}
      onPointerEnter={(e) => {
        warm();
        onPointerEnter?.(e);
      }}
      onTouchStart={(e) => {
        warm();
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        warm();
        onFocus?.(e);
      }}
      {...rest}
    />
  );
}
