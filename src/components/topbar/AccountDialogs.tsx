"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { needsLogin } from "@/lib/authProtocol";
import { deleteAccount, logout } from "@/lib/client/account";
import { clearLocalHistory, flush, unsavedCount } from "@/lib/client/historyStore";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { closePanel } from "./uiStore";

/** Xóa tài khoản (Phase 12): hỏi xác nhận rồi xóa mọi dữ liệu trên máy chủ và bản nhớ tạm ở máy này. */
export function DeleteAccountDialog() {
  const [state, setState] = useState<"ask" | "busy" | "done" | "error">("ask");
  const [msg, setMsg] = useState("");
  const run = async () => {
    setState("busy");
    const r = await deleteAccount();
    if (r === "ok") {
      clearLocalHistory();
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

/**
 * Đăng xuất (Phase 12): gửi nốt lượt chưa lưu, xóa phiên, rồi xóa lịch sử nhớ tạm ở máy này. Suôn sẻ thì chỉ thoáng qua;
 * còn lượt chưa lưu được hoặc máy chủ không trả lời thì dừng lại hỏi.
 */
export function LogoutDialog() {
  const pathname = usePathname();
  const [state, setState] = useState<"busy" | "unsaved" | "error">("busy");
  const [unsaved, setUnsaved] = useState(0);

  const run = async (force: boolean) => {
    setState("busy");
    if (!force && unsavedCount() > 0) {
      await Promise.race([flush(), new Promise((r) => setTimeout(r, 6_000))]);
      const left = unsavedCount();
      if (left > 0) {
        setUnsaved(left);
        setState("unsaved");
        return;
      }
    }
    if (!(await logout())) {
      setState("error");
      return;
    }
    clearLocalHistory();
    if (needsLogin(pathname)) window.location.assign("/");
    else closePanel();
  };
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run(false);
  });

  if (state === "busy") {
    return (
      <Dialog key="busy" title="Đang đăng xuất…" onClose={closePanel} busy initialFocus="none">
        {null}
      </Dialog>
    );
  }
  return (
    <Dialog key={state} title={state === "unsaved" ? "Còn lượt chưa lưu" : "Chưa đăng xuất được"} onClose={closePanel}>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
        {state === "unsaved"
          ? `Máy chủ đang bận nên ${unsaved} lượt thoại vừa rồi chưa lên được tài khoản. Đăng xuất bây giờ thì mất các lượt đó.`
          : "Không kết nối được tới máy chủ, nên máy này vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại."}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_PRIMARY} onClick={closePanel}>
          Ở lại
        </button>
        <button type="button" className={BTN_QUIET} onClick={() => void run(state === "unsaved" || unsaved > 0)}>
          {state === "unsaved" ? "Vẫn đăng xuất" : "Thử lại"}
        </button>
      </div>
    </Dialog>
  );
}
