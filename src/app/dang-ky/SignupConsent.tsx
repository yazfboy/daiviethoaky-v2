"use client";

import { useEffect, useRef, useState } from "react";
import { DataNotice } from "@/components/DataNotice";
import { TransitionLink } from "@/components/motion/PageTransition";
import { BTN_PRIMARY, BTN_QUIET } from "@/components/topbar/Dialog";
import { AvatarFallback } from "@/components/topbar/icons";
import type { PendingProfile } from "@/lib/authProtocol";

type State =
  | { kind: "loading" }
  | { kind: "expired" }
  | { kind: "ask"; profile: PendingProfile; next: string }
  | { kind: "busy"; profile: PendingProfile; next: string }
  | { kind: "declined" }
  | { kind: "error"; profile: PendingProfile; next: string; message: string };

const LINK = "text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar";

export function SignupConsent() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const res = await fetch("/api/auth/dang-ky", { cache: "no-store" });
        if (!res.ok) {
          if (!off) setState({ kind: "expired" });
          return;
        }
        const data = (await res.json()) as { profile: PendingProfile; next: string };
        if (!off) setState({ kind: "ask", profile: data.profile, next: data.next });
      } catch {
        if (!off) setState({ kind: "expired" });
      }
    })();
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    if (state.kind === "declined" || state.kind === "expired") headingRef.current?.focus();
  }, [state.kind]);

  const accept = async () => {
    if (state.kind !== "ask" && state.kind !== "error") return;
    const { profile, next } = state;
    setState({ kind: "busy", profile, next });
    try {
      const res = await fetch("/api/auth/dang-ky", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dongY: true }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { next?: string };
        // Tải hẳn trang đích để máy chủ đọc cookie phiên mới.
        window.location.assign(data.next || next || "/");
        return;
      }
      if (res.status === 404) {
        setState({ kind: "expired" });
        return;
      }
      setState({
        kind: "error",
        profile,
        next,
        message:
          res.status === 429
            ? "Thao tác hơi dồn. Đợi vài phút rồi bấm lại."
            : "Máy chủ dữ liệu đang khởi động hoặc đang bận nên chưa tạo được tài khoản. Đợi chừng một phút rồi bấm lại.",
      });
    } catch {
      setState({ kind: "error", profile, next, message: "Không kết nối được tới máy chủ. Kiểm tra mạng rồi bấm lại." });
    }
  };

  const decline = async () => {
    try {
      await fetch("/api/auth/dang-ky", { method: "DELETE", cache: "no-store" });
    } catch {
      // cookie tạm tự hết hạn sau 15 phút
    }
    setState({ kind: "declined" });
  };

  const card = "frame-double rounded-lg bg-scroll px-5 py-7 text-ink sm:px-9 sm:py-8";

  if (state.kind === "loading") {
    return <div className={`${card} min-h-[24rem]`} aria-busy="true" />;
  }
  if (state.kind === "expired" || state.kind === "declined") {
    return (
      <div className={card}>
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-[1.8rem] leading-tight text-cinnabar-deep focus-visible:outline-none sm:text-[2.1rem]">
          {state.kind === "declined" ? "Chưa tạo tài khoản" : "Lượt đăng ký đã hết hạn"}
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          {state.kind === "declined"
            ? "Bạn chưa đồng ý nên app không lưu gì về bạn. Bạn vẫn xem được trang chủ, bản đồ và trang Giới thiệu."
            : "Trang này chỉ mở được ngay sau khi đăng nhập Google lần đầu, trong vòng 15 phút. Bạn đăng nhập lại là được."}
        </p>
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          <TransitionLink href="/" className={LINK}>
            Về trang chủ
          </TransitionLink>
          <a href="/dang-nhap" className={LINK}>
            Đăng nhập lại
          </a>
        </p>
      </div>
    );
  }

  const { profile } = state;
  const busy = state.kind === "busy";
  return (
    <div className={card}>
      <h1 className="font-display text-[1.8rem] leading-tight text-cinnabar-deep sm:text-[2.1rem]">Đôi lời trước khi tạo tài khoản</h1>
      <div className="mt-4 flex items-center gap-3 rounded bg-paper-deep/60 px-3 py-2.5">
        {profile.picture ? (
          <img src={profile.picture} alt="" width={40} height={40} referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <AvatarFallback name={profile.name} className="h-10 w-10" />
        )}
        <div className="min-w-0">
          <p className="truncate text-[15px] text-ink">{profile.name}</p>
          <p className="truncate text-[14px] text-ink-faint">{profile.email}</p>
        </div>
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-ink">
        Đây là lần đầu tài khoản Google này vào Đại Việt Họa Ký. Mời bạn đọc kỹ trước khi đồng ý:
      </p>
      <DataNotice className="mt-3" />
      {state.kind === "error" && (
        <p role="alert" className="mt-4 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
          {state.message}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void accept()} disabled={busy} className={BTN_PRIMARY}>
          {busy ? "Đang tạo tài khoản…" : "Tôi đủ 18 tuổi và đồng ý"}
        </button>
        <button type="button" onClick={() => void decline()} disabled={busy} className={BTN_QUIET}>
          Không đồng ý
        </button>
      </div>
      <p className="mt-4 text-[13.5px] leading-relaxed text-ink-faint">
        Đồng ý thì app tạo tài khoản và gửi một mail xác nhận tới {profile.email}. Không đồng ý thì không có gì được lưu.
      </p>
    </div>
  );
}
