"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TransitionLink } from "@/components/motion/PageTransition";
import { Portrait } from "@/components/Portrait";
import { loginHref, needsLogin } from "@/lib/authProtocol";
import { deleteAccount, logout, useAccount } from "@/lib/client/account";
import { inertOthers } from "@/lib/client/consent";
import { CHARACTERS } from "@/lib/characters";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { AvatarFallback, CaretMark, CloseMark, MenuMark } from "./icons";
import { closePanel, openPanel, useTopPanel } from "./uiStore";
import { useMenu } from "./useMenu";

// Thanh trên cùng ở mọi trang (Phase 12): Trò chuyện (chọn nhanh 4 nhân vật), Lịch sử, Giới thiệu, Góp ý, Cài đặt và
// nút tài khoản. Màn rộng (≥ 1024 px): một hàng cao 56 px. Hẹp hơn: cao 48 px, các mục gọn vào nút mục lục.
// Màn chat trên điện thoại (< 768 px): thanh này ẩn, nút mục lục nằm ở đầu màn chat (phương án A, xem MenuButton).
// Thanh nằm dưới intro và rồng chuyển cảnh (z-index thấp hơn), không che chúng.

const NAV_ITEM =
  "relative inline-flex min-h-11 items-center gap-1.5 rounded px-3 text-[15px] text-cream transition-colors hover:text-quy aria-[current=page]:text-quy aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1.5 aria-[current=page]:after:h-px aria-[current=page]:after:bg-quy";

export function TopBar() {
  const pathname = usePathname();
  const panel = useTopPanel();

  // Đổi trang thì đóng mọi tấm đang mở.
  useEffect(() => {
    closePanel();
  }, [pathname]);

  const current = (href: string) => (pathname === href ? ("page" as const) : undefined);

  return (
    <>
      <header className="topbar lacquer-bar on-then sticky top-0 z-40">
        <div className="mx-auto flex h-[var(--topbar-h)] max-w-[1560px] items-center gap-2 px-2 sm:px-5 lg:gap-4 lg:px-8">
          <TransitionLink href="/" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded px-1 text-quy" aria-label="Đại Việt Họa Ký, về trang chủ">
            <img src="/nhan-dien/logo-nho.webp" alt="" width={224} height={224} className="h-8 w-8 lg:h-9 lg:w-9" />
            <span className="font-display text-[1.2rem] leading-none whitespace-nowrap lg:text-[1.35rem]">Đại Việt Họa Ký</span>
          </TransitionLink>

          <nav aria-label="Mục chính" className="hidden items-center lg:ml-4 lg:flex">
            <ChatPicker />
            <TransitionLink href="/lich-su" className={NAV_ITEM} aria-current={current("/lich-su")}>
              Lịch sử
            </TransitionLink>
            <TransitionLink href="/gioi-thieu" className={NAV_ITEM} aria-current={current("/gioi-thieu")}>
              Giới thiệu
            </TransitionLink>
            <button type="button" className={NAV_ITEM} onClick={() => openPanel("feedback")}>
              Góp ý
            </button>
            <button type="button" className={NAV_ITEM} onClick={() => openPanel("settings")}>
              Cài đặt
            </button>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <AccountControl />
            <MenuButton className="lg:hidden" />
          </div>
        </div>
      </header>

      {panel === "menu" && <MobileMenu />}
      {panel === "delete-account" && <DeleteAccountDialog />}
      {(panel === "feedback" || panel === "settings") && <ComingDialog panel={panel} />}
    </>
  );
}

/** Nút mục lục (điện thoại, máy tính bảng). Màn chat trên điện thoại đặt nút này ở đầu màn chat. */
export function MenuButton({ className = "" }: { className?: string }) {
  const panel = useTopPanel();
  return (
    <button
      type="button"
      onClick={() => (panel === "menu" ? closePanel() : openPanel("menu"))}
      aria-expanded={panel === "menu"}
      aria-label="Mở mục lục"
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded text-cream transition-colors hover:text-quy ${className}`}
    >
      <MenuMark />
    </button>
  );
}

function ChatPicker() {
  const { open, close, buttonProps, menuProps } = useMenu();
  const pathname = usePathname();
  return (
    <div className="relative">
      <button type="button" className={NAV_ITEM} aria-current={pathname.startsWith("/tro-chuyen/") ? "page" : undefined} {...buttonProps}>
        Trò chuyện
        <CaretMark className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          {...menuProps}
          aria-label="Trò chuyện với"
          className="topbar-pop absolute top-full left-0 z-50 mt-1 w-72 rounded-md border border-dong/40 bg-then-soft p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
        >
          {CHARACTERS.filter((c) => c.available).map((c) => (
            <TransitionLink
              key={c.id}
              href={`/tro-chuyen/${c.id}`}
              role="menuitem"
              tabIndex={-1}
              onClick={() => close()}
              className="flex min-h-12 items-center gap-3 rounded px-2 py-1.5 text-cream transition-colors hover:bg-then-line/60 hover:text-quy focus-visible:bg-then-line/60"
            >
              <Portrait character={c} face className="h-10 w-9 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="font-display block text-[1.05rem] leading-tight">{c.name}</span>
                <span className="block text-[13px] text-cream-muted">{c.title}</span>
              </span>
            </TransitionLink>
          ))}
        </div>
      )}
    </div>
  );
}

function Avatar({ name, picture, className = "h-9 w-9" }: { name?: string; picture?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!picture || broken) return <AvatarFallback name={name} className={className} />;
  return (
    <img
      src={picture}
      alt=""
      width={36}
      height={36}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`rounded-full object-cover ring-1 ring-dong/50 ${className}`}
    />
  );
}

/**
 * Nút tài khoản. Lúc dựng sẵn trên server chưa biết đăng nhập hay chưa, nên vẽ cả hai; CSS theo html[data-auth]
 * (script đầu trang đặt từ cookie dvhk_dn) ẩn bản không đúng, không chớp và không xô lệch bố cục.
 */
function AccountControl() {
  const account = useAccount();
  const pathname = usePathname();
  const showGuest = account.status !== "user";
  const showUser = account.status !== "guest";
  return (
    <>
      {showGuest && (
        <a
          href={loginHref(pathname)}
          className={`${account.status === "unknown" ? "auth-guest" : ""} inline-flex min-h-11 shrink-0 items-center rounded-md border border-dong/60 px-3 text-[14px] whitespace-nowrap text-quy transition hover:border-quy hover:bg-quy/10`}
        >
          Đăng nhập
        </a>
      )}
      {showUser && <UserMenu ssrOnly={account.status === "unknown"} />}
    </>
  );
}

function UserMenu({ ssrOnly }: { ssrOnly: boolean }) {
  const account = useAccount();
  const pathname = usePathname();
  const { open, close, buttonProps, menuProps } = useMenu();
  const user = account.status === "user" ? account.user : null;

  const doLogout = async () => {
    close();
    await logout();
    if (needsLogin(pathname)) window.location.assign("/");
  };

  return (
    <div className={`relative ${ssrOnly ? "auth-user" : ""}`}>
      <button
        type="button"
        aria-label={user ? `Tài khoản của ${user.name}` : "Tài khoản"}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full"
        {...buttonProps}
      >
        <Avatar name={user?.name} picture={user?.picture} />
      </button>
      {open && (
        <div
          {...menuProps}
          aria-label="Tài khoản"
          className="topbar-pop absolute top-full right-0 z-50 mt-1 w-[min(18rem,calc(100vw-1rem))] rounded-md border border-dong/40 bg-then-soft p-1.5 text-cream shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-3 border-b border-then-line px-2 pt-1.5 pb-3">
            <Avatar name={user?.name} picture={user?.picture} className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-[15px] text-cream">{user?.name ?? "Đang tải…"}</p>
              <p className="truncate text-[13px] text-cream-muted">{user?.email ?? ""}</p>
            </div>
          </div>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => void doLogout()} className="mt-1 flex min-h-11 w-full items-center rounded px-2 text-left text-[15px] transition-colors hover:bg-then-line/60 hover:text-quy focus-visible:bg-then-line/60">
            Đăng xuất
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              close();
              openPanel("delete-account");
            }}
            className="flex min-h-11 w-full items-center rounded px-2 text-left text-[15px] text-[#f0a493] transition-colors hover:bg-then-line/60 focus-visible:bg-then-line/60"
          >
            Xóa tài khoản…
          </button>
        </div>
      )}
    </div>
  );
}

/** Mục lục trên màn hẹp: tấm phủ kín màn hình, có hàng đầu giống thanh trên cùng, Esc hay nút đóng để tắt. */
function MobileMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const account = useAccount();
  const pathname = usePathname();
  const user = account.status === "user" ? account.user : null;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const undo = inertOthers(el);
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePanel();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(el.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      undo();
    };
  }, []);

  const row = "flex min-h-12 w-full items-center rounded px-3 text-left text-[17px] text-cream transition-colors hover:bg-then-line/60 hover:text-quy";

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Mục lục" className="mobile-menu lacquer-bar on-then fixed inset-0 z-50 flex flex-col overflow-y-auto">
      <div className="flex h-12 shrink-0 items-center gap-2 px-2 sm:px-5">
        <span className="inline-flex items-center gap-2 px-1 text-quy">
          <img src="/nhan-dien/logo-nho.webp" alt="" width={224} height={224} className="h-8 w-8" />
          <span className="font-display text-[1.2rem] leading-none">Đại Việt Họa Ký</span>
        </span>
        <button type="button" data-autofocus onClick={closePanel} aria-label="Đóng mục lục" className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded text-cream hover:text-quy">
          <CloseMark />
        </button>
      </div>

      <div className="mx-auto w-full max-w-xl flex-1 px-3 pt-3 pb-8 sm:px-5">
        <p className="px-3 text-[14px] text-cream-muted">Trò chuyện với</p>
        <ul className="mt-2 grid grid-cols-4 gap-1.5">
          {CHARACTERS.filter((c) => c.available).map((c) => (
            <li key={c.id}>
              <TransitionLink
                href={`/tro-chuyen/${c.id}`}
                onClick={() => closePanel()}
                className="flex flex-col items-center gap-1.5 rounded px-1 py-2 text-center text-cream transition-colors hover:bg-then-line/60 hover:text-quy"
              >
                <Portrait character={c} face className="h-16 w-14" />
                <span className="font-display text-[14px] leading-tight">{c.name}</span>
              </TransitionLink>
            </li>
          ))}
        </ul>

        <nav aria-label="Mục chính" className="mt-4 border-t border-then-line pt-3">
          <TransitionLink href="/lich-su" onClick={() => closePanel()} className={row} aria-current={pathname === "/lich-su" ? "page" : undefined}>
            Lịch sử
          </TransitionLink>
          <TransitionLink href="/gioi-thieu" onClick={() => closePanel()} className={row} aria-current={pathname === "/gioi-thieu" ? "page" : undefined}>
            Giới thiệu
          </TransitionLink>
          <button type="button" className={row} onClick={() => openPanel("feedback")}>
            Góp ý
          </button>
          <button type="button" className={row} onClick={() => openPanel("settings")}>
            Cài đặt
          </button>
        </nav>

        <div className="mt-4 border-t border-then-line pt-4">
          {account.status === "user" ? (
            <>
              <div className="flex items-center gap-3 px-3">
                <Avatar name={user?.name} picture={user?.picture} className="h-10 w-10 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] text-cream">{user?.name ?? "Đang tải…"}</p>
                  <p className="truncate text-[13px] text-cream-muted">{user?.email ?? ""}</p>
                </div>
              </div>
              <button
                type="button"
                className={`${row} mt-2`}
                onClick={async () => {
                  closePanel();
                  await logout();
                  if (needsLogin(pathname)) window.location.assign("/");
                }}
              >
                Đăng xuất
              </button>
              <button type="button" className={`${row} text-[#f0a493]`} onClick={() => openPanel("delete-account")}>
                Xóa tài khoản…
              </button>
            </>
          ) : (
            <a href={loginHref(pathname)} className="mx-3 inline-flex min-h-11 items-center rounded-md border border-dong/60 px-4 text-[15px] text-quy hover:border-quy hover:bg-quy/10">
              Đăng nhập bằng Google
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function DeleteAccountDialog() {
  const [state, setState] = useState<"ask" | "busy" | "done" | "error">("ask");
  const [msg, setMsg] = useState("");
  const run = async () => {
    setState("busy");
    const r = await deleteAccount();
    if (r === "ok") {
      setState("done");
      return;
    }
    setMsg(
      r === "rate-limited"
        ? "Thao tác hơi dồn. Đợi vài phút rồi thử lại."
        : r === "network"
          ? "Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại."
          : "Máy chủ dữ liệu đang bận hoặc đang khởi động. Đợi chừng một phút rồi thử lại; tài khoản chưa bị xóa.",
    );
    setState("error");
  };
  if (state === "done") {
    return (
      <Dialog title="Đã xóa tài khoản" onClose={() => window.location.assign("/")}>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          Tài khoản và toàn bộ dữ liệu của bạn trên máy chủ đã được xóa. Nếu sau này đăng nhập lại bằng Google, bạn sẽ bắt đầu như người mới.
        </p>
        <div className="mt-6">
          <button type="button" className={BTN_PRIMARY} onClick={() => window.location.assign("/")}>
            Về trang chủ
          </button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Xóa tài khoản?" onClose={closePanel} busy={state === "busy"} initialFocus="none">
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
        <p>
          Máy chủ sẽ xóa ngay <strong className="font-semibold text-ink">tên, email, ảnh đại diện, mọi cuộc trò chuyện và góp ý</strong> gắn với tài
          khoản này. Không khôi phục được.
        </p>
        <p>Nếu sau này đăng nhập lại bằng Google, bạn sẽ bắt đầu như người mới, không còn lịch sử cũ.</p>
        {state === "error" && (
          <p role="alert" className="rounded border border-cinnabar/50 bg-paper px-3 py-2 text-cinnabar-deep">
            {msg}
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={closePanel} disabled={state === "busy"}>
          Giữ tài khoản
        </button>
        <button type="button" className={BTN_PRIMARY} onClick={() => void run()} disabled={state === "busy"}>
          {state === "busy" ? "Đang xóa…" : "Xóa vĩnh viễn"}
        </button>
      </div>
    </Dialog>
  );
}

/** Góp ý và Cài đặt: làm ở bước 3 của Phase 12. */
function ComingDialog({ panel }: { panel: "feedback" | "settings" }) {
  return (
    <Dialog title={panel === "feedback" ? "Góp ý" : "Cài đặt"} onClose={closePanel}>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
        {panel === "feedback"
          ? "Ô gửi góp ý và nút “Báo sai sử” dưới lời đáp sẽ có ở bước 3 của Phase 12."
          : "Tiếng hiệu ứng, giọng đọc và cỡ chữ lời thoại sẽ chỉnh được ở đây từ bước 3 của Phase 12."}
      </p>
      <div className="mt-6">
        <button type="button" className={BTN_PRIMARY} onClick={closePanel}>
          Đóng
        </button>
      </div>
    </Dialog>
  );
}
