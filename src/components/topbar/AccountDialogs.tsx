"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { needsLogin } from "@/lib/authProtocol";
import { accountKey, logout, removeAccount } from "@/lib/client/account";
import { clearAccountHistory } from "@/lib/client/historyStore";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { closePanel } from "./uiStore";

const NO_SERVER = "Không kết nối được tới máy chủ, nên máy này vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại.";

/** Xóa tài khoản đang đăng nhập cùng mọi lịch sử của nó trên máy này (Phase 12). */
export function DeleteAccountDialog() {
  const [state, setState] = useState<"ask" | "busy" | "error">("ask");
  const run = async () => {
    setState("busy");
    // Đăng xuất trước: còn phiên mà tài khoản đã xóa thì máy này kẹt ở trạng thái nửa vời.
    const key = accountKey();
    if (!(await logout())) {
      setState("error");
      return;
    }
    if (key) {
      clearAccountHistory(key);
      removeAccount(key);
    }
    window.location.assign("/");
  };
  return (
    <Dialog title="Xóa tài khoản?" onClose={closePanel} busy={state === "busy"} initialFocus="none">
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
        Tài khoản và <strong className="font-semibold text-ink">mọi cuộc trò chuyện của nó</strong> sẽ bị xóa khỏi máy này. Dữ liệu chỉ có ở máy này
        nên không khôi phục được.
      </p>
      {state === "error" && (
        <p role="alert" className="mt-3 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
          Chưa xóa gì. {NO_SERVER}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={closePanel} disabled={state === "busy"}>
          Giữ lại
        </button>
        <button type="button" className={BTN_PRIMARY} onClick={() => void run()} disabled={state === "busy"}>
          {state === "busy" ? "Đang xóa…" : "Xóa tài khoản"}
        </button>
      </div>
    </Dialog>
  );
}

/** Đăng xuất (Phase 12). Lịch sử nằm lại trên máy, đăng nhập đúng tài khoản này mới hiện ra. Chỉ thoáng qua nếu suôn sẻ. */
export function LogoutDialog() {
  const pathname = usePathname();
  const [failed, setFailed] = useState(false);
  const run = async () => {
    setFailed(false);
    if (!(await logout())) setFailed(true);
    else if (needsLogin(pathname)) window.location.assign("/");
    else closePanel();
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  });
  if (!failed) {
    return (
      <Dialog key="busy" title="Đang đăng xuất…" onClose={closePanel} busy initialFocus="none">
        {null}
      </Dialog>
    );
  }
  return (
    <Dialog key="failed" title="Chưa đăng xuất được" onClose={closePanel}>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">{NO_SERVER}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_PRIMARY} onClick={() => void run()}>
          Thử lại
        </button>
        <button type="button" className={BTN_QUIET} onClick={closePanel}>
          Đóng
        </button>
      </div>
    </Dialog>
  );
}
