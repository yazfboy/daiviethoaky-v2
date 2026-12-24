"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { needsLogin } from "@/lib/authProtocol";
import { logout } from "@/lib/client/account";
import { clearAccountHistory } from "@/lib/client/historyStore";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { closePanel } from "./uiStore";

const NO_SERVER = "Không kết nối được tới máy chủ, nên máy này vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại.";

/** Xóa mọi lịch sử của tài khoản đang đăng nhập trên máy này, quên việc đã đồng ý, rồi đăng xuất (Phase 12). */
export function ForgetDeviceDialog() {
  const [state, setState] = useState<"ask" | "busy" | "error">("ask");
  const run = async () => {
    setState("busy");
    // Xóa trước khi đăng xuất: mất cookie tài khoản thì không còn biết lịch sử nào là của người này.
    clearAccountHistory();
    if (await logout(true)) window.location.assign("/");
    else setState("error");
  };
  return (
    <Dialog title="Xóa dữ liệu trên máy này?" onClose={closePanel} busy={state === "busy"} initialFocus="none">
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
        <p>
          Trình duyệt sẽ xóa <strong className="font-semibold text-ink">mọi cuộc trò chuyện của tài khoản này</strong> và đăng xuất. Lịch sử chỉ có ở
          máy này nên không khôi phục được.
        </p>
        <p>
          Muốn gỡ hẳn quyền của app với tài khoản Google, bạn vào{" "}
          <a
            href="https://myaccount.google.com/connections"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar"
          >
            trang kết nối của Google
          </a>
          .
        </p>
        {state === "error" && (
          <p role="alert" className="rounded border border-cinnabar/50 bg-paper px-3 py-2 text-cinnabar-deep">
            Đã xóa lịch sử. {NO_SERVER}
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={closePanel} disabled={state === "busy"}>
          Giữ lại
        </button>
        <button type="button" className={BTN_PRIMARY} onClick={() => void run()} disabled={state === "busy"}>
          {state === "busy" ? "Đang xóa…" : state === "error" ? "Thử đăng xuất lại" : "Xóa và đăng xuất"}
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
