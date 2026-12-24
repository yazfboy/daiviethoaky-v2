"use client";

import { useId, useState } from "react";
import { loginHref } from "@/lib/authProtocol";
import { getCharacter } from "@/lib/characters";
import { useAccount } from "@/lib/client/account";
import { retryAfterOf } from "@/lib/client/apiStatus";
import { FEEDBACK_MAX_CHARS, type FeedbackBody } from "@/lib/feedbackProtocol";
import { rateLimitMessage } from "@/lib/guardProtocol";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { closePanel, reportTarget } from "./uiStore";

/** Góp ý chung, hoặc "Báo sai sử" cho một lời đáp (Phase 12). Gửi về mail của nhóm. */
export function FeedbackDialog() {
  const [target] = useState(reportTarget);
  const [text, setText] = useState("");
  const [state, setState] = useState<"edit" | "busy" | "done">("edit");
  const [error, setError] = useState<string | null>(null);
  const account = useAccount();
  const fieldId = useId();
  const name = target ? getCharacter(target.characterId)?.name : null;

  const send = async () => {
    if (!text.trim() || state === "busy") return;
    setState("busy");
    setError(null);
    const body: FeedbackBody = target ? { kind: "sai-su", body: text, ...target } : { kind: "chung", body: text };
    try {
      const res = await fetch("/api/gop-y", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      if (res.ok) {
        setState("done");
        return;
      }
      if (res.status === 401) {
        window.location.assign(loginHref(window.location.pathname + window.location.search));
        return;
      }
      setError(
        res.status === 429
          ? rateLimitMessage("feedback", await retryAfterOf(res))
          : "Máy chủ đang bận nên góp ý chưa gửi được. Chữ bạn viết vẫn còn đây, đợi một lát rồi gửi lại.",
      );
    } catch {
      setError("Không kết nối được tới máy chủ. Kiểm tra mạng rồi gửi lại.");
    }
    setState("edit");
  };

  if (state === "done") {
    return (
      <Dialog key="done" title="Cảm ơn bạn" onClose={closePanel}>
        <p role="status" className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          {target ? "Nhóm đã nhận được chỗ bạn báo và sẽ đối chiếu lại với sử liệu." : "Nhóm đã nhận được góp ý của bạn."}
        </p>
        <div className="mt-6">
          <button type="button" className={BTN_PRIMARY} onClick={closePanel}>
            Đóng
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog key="edit" title={target ? "Báo sai sử" : "Góp ý"} onClose={closePanel} busy={state === "busy"}>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {target && (
          <blockquote className="mb-4 max-h-32 overflow-y-auto border-l-2 border-line pl-3 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-soft">
            <span className="font-display text-cinnabar">{name}: </span>
            {target.reply}
          </blockquote>
        )}
        <label htmlFor={fieldId} className="block text-[15px] text-ink">
          {target ? "Chỗ nào chưa đúng? Có nguồn sử liệu thì ghi kèm giúp nhóm." : "Bạn muốn nhóm sửa hay thêm điều gì?"}
        </label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={FEEDBACK_MAX_CHARS}
          className="mt-2 w-full resize-y rounded-md border border-line bg-paper/70 px-3 py-2.5 text-base leading-snug text-ink focus:border-cinnabar"
        />
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-faint">
          {account.status === "user"
            ? "Nhóm thấy email của bạn để trả lời khi cần."
            : "Bạn chưa đăng nhập nên nhóm không biết ai gửi. Muốn được trả lời thì ghi cách liên lạc vào góp ý."}
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="submit" className={BTN_PRIMARY} disabled={!text.trim() || state === "busy"}>
            {state === "busy" ? "Đang gửi…" : "Gửi"}
          </button>
          <button type="button" className={BTN_QUIET} onClick={closePanel} disabled={state === "busy"}>
            Đóng
          </button>
        </div>
      </form>
    </Dialog>
  );
}
