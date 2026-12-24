"use client";

import { useEffect, useId, useState } from "react";
import { DataNotice } from "@/components/DataNotice";
import { TransitionLink } from "@/components/motion/PageTransition";
import { BTN_PRIMARY } from "@/components/topbar/Dialog";
import { accountNames, createAccount, NAME_MAX, NAME_MIN, PASSWORD_MIN, signIn, type AuthResult } from "@/lib/client/account";

const LINK = "text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar";
const INPUT =
  "mt-1.5 block min-h-11 w-full rounded-md border border-line bg-paper/70 px-3 text-base text-ink transition-colors hover:border-ink-faint/60 focus:border-cinnabar";

const ERRORS: Record<Exclude<AuthResult, "ok">, string> = {
  "name-taken": "Máy này đã có tài khoản tên đó. Đăng nhập, hoặc chọn tên khác.",
  "no-account": "Máy này chưa có tài khoản tên đó. Tài khoản chỉ dùng được trên máy và trình duyệt đã tạo nó.",
  "wrong-password": "Mật khẩu chưa đúng. Mật khẩu không lấy lại được; nếu quên hẳn, bạn tạo một tài khoản khác.",
  "storage-blocked": "Trình duyệt đang chặn hoặc đã hết chỗ lưu dữ liệu nên chưa tạo được tài khoản. Thử tắt chế độ chặn cookie.",
  insecure: "Trang phải mở bằng https thì mới tạo tài khoản và đăng nhập được.",
  "rate-limited": "Bạn thử hơi nhiều lần liền. Đợi vài phút rồi thử lại.",
  network: "Máy chủ chưa trả lời, có thể đang khởi động. Đợi chừng một phút rồi bấm lại.",
};

/** Tạo tài khoản (kèm xác nhận 18+ và thông báo dữ liệu) hoặc đăng nhập. Mật khẩu không rời khỏi trình duyệt. */
export function AccountForm({ next, character }: { next: string; character: string | null }) {
  const id = useId();
  const [mode, setMode] = useState<"create" | "sign-in">("create");
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creating = mode === "create";

  // Máy đã có tài khoản thì mở sẵn phần đăng nhập; chỉ có một tài khoản thì điền luôn tên.
  useEffect(() => {
    const names = accountNames();
    if (names.length > 0) setMode("sign-in");
    if (names.length === 1) setName(names[0]);
    setReady(true);
  }, []);

  const switchTo = (m: "create" | "sign-in") => {
    setMode(m);
    setError(null);
    setPassword("");
    setAgain("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !ready) return;
    const problem =
      name.trim().length < NAME_MIN
        ? `Tên tài khoản cần từ ${NAME_MIN} ký tự.`
        : !creating
          ? null
          : password.length < PASSWORD_MIN
            ? `Mật khẩu cần từ ${PASSWORD_MIN} ký tự.`
            : password !== again
              ? "Hai lần nhập mật khẩu chưa giống nhau."
              : !agreed
                ? "Bạn cần xác nhận đủ 18 tuổi và đồng ý với thông báo dữ liệu."
                : null;
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const r = creating ? await createAccount(name, password) : await signIn(name, password);
    if (r === "ok") {
      // Tải hẳn trang đích để máy chủ đọc cookie phiên mới.
      window.location.assign(next);
      return;
    }
    setBusy(false);
    setError(ERRORS[r]);
  };

  const target = character ? ` để trò chuyện với ${character}` : "";
  return (
    <div className="frame-double rounded-lg bg-scroll px-5 py-7 text-ink sm:px-9 sm:py-9" style={{ visibility: ready ? "visible" : "hidden" }}>
      <h1 className="font-display text-[1.9rem] leading-tight text-cinnabar-deep sm:text-[2.3rem]">
        {creating ? "Tạo tài khoản" : "Đăng nhập"}
        {target}
      </h1>
      <p className="mt-3 text-[15.5px] leading-relaxed text-ink-soft">
        Tài khoản và lịch sử trò chuyện nằm ngay trong trình duyệt này, không gửi lên máy chủ. Sang máy khác thì tạo tài khoản mới.
      </p>

      <form onSubmit={(e) => void submit(e)} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${id}-ten`} className="text-[15px]">
            Tên tài khoản
          </label>
          <input
            id={`${id}-ten`}
            name="username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            autoComplete="username"
            autoCapitalize="off"
            spellCheck={false}
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor={`${id}-mk`} className="text-[15px]">
            Mật khẩu
          </label>
          <input
            id={`${id}-mk`}
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={creating ? "new-password" : "current-password"}
            aria-describedby={creating ? `${id}-mk-note` : undefined}
            className={INPUT}
          />
          {creating && (
            <p id={`${id}-mk-note`} className="mt-1.5 text-[13.5px] leading-relaxed text-ink-faint">
              Từ {PASSWORD_MIN} ký tự. Quên thì không lấy lại được, nên bạn ghi nhớ hoặc để trình duyệt lưu giúp.
            </p>
          )}
        </div>
        {creating && (
          <>
            <div>
              <label htmlFor={`${id}-mk2`} className="text-[15px]">
                Nhập lại mật khẩu
              </label>
              <input
                id={`${id}-mk2`}
                type="password"
                value={again}
                onChange={(e) => setAgain(e.target.value)}
                autoComplete="new-password"
                className={INPUT}
              />
            </div>
            <div role="region" aria-label="Thông báo dữ liệu" tabIndex={0} className="max-h-52 overflow-y-auto rounded-md border border-line bg-paper/50 px-4 py-3">
              <DataNotice className="!text-[14px]" />
            </div>
            <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-relaxed">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-cinnabar" />
              Tôi đủ 18 tuổi, đã đọc và đồng ý với thông báo dữ liệu ở trên.
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] leading-relaxed text-cinnabar-deep">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${BTN_PRIMARY} min-w-32`}>
          {busy ? "Đang vào…" : creating ? "Tạo tài khoản" : "Đăng nhập"}
        </button>
      </form>

      <p className="mt-6 border-t border-line pt-4 text-[15px] leading-relaxed text-ink-soft">
        {creating ? "Máy này đã có tài khoản của bạn? " : "Chưa có tài khoản trên máy này? "}
        <button type="button" className={LINK} onClick={() => switchTo(creating ? "sign-in" : "create")}>
          {creating ? "Đăng nhập" : "Tạo tài khoản"}
        </button>
        . Chưa muốn thì bạn vẫn xem được{" "}
        <TransitionLink href="/" className={LINK}>
          trang chủ và bản đồ
        </TransitionLink>
        .
      </p>
    </div>
  );
}
