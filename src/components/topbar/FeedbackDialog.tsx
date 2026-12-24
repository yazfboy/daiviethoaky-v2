"use client";

import { useId, useState } from "react";
import { getCharacter } from "@/lib/characters";
import { AUTHOR } from "@/lib/contact";
import { FEEDBACK_MAX_CHARS, feedbackMail, type FeedbackMail } from "@/lib/feedback";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";
import { closePanel, reportTarget } from "./uiStore";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Góp ý chung, hoặc "Báo sai sử" cho một lời đáp (Phase 12): mở ứng dụng mail của người dùng với nội dung điền sẵn. */
export function FeedbackDialog() {
  const [target] = useState(reportTarget);
  const [text, setText] = useState("");
  const [opened, setOpened] = useState<FeedbackMail | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const fieldId = useId();
  const name = target ? getCharacter(target.characterId)?.name : null;

  const send = async () => {
    if (!text.trim()) return;
    const mail = feedbackMail(text, target);
    // Nội dung dài: chép sẵn để người dùng dán vào thư vừa mở. Chép xong mới mở, vì mở mail làm trang mất focus.
    setCopied(mail.needsPaste ? await copy(mail.body) : null);
    setOpened(mail);
    // Bấm qua một thẻ link thay vì đổi địa chỉ trang, để trình duyệt không coi là đang rời trang.
    const a = document.createElement("a");
    a.href = mail.href;
    document.body.append(a);
    a.click();
    a.remove();
  };

  if (opened) {
    return (
      <Dialog key="opened" title="Bấm gửi trong ứng dụng mail" onClose={closePanel}>
        <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
          <p role="status">
            {opened.needsPaste && copied
              ? "Nội dung hơi dài nên đã được chép sẵn: dán vào thư vừa mở rồi bấm gửi. Cảm ơn bạn đã góp ý."
              : opened.needsPaste
                ? "Nội dung hơi dài nên không điền sẵn được. Bấm Chép nội dung, dán vào thư vừa mở rồi gửi. Cảm ơn bạn đã góp ý."
                : "Thư đã điền sẵn, bạn chỉ cần bấm gửi. Cảm ơn bạn đã góp ý."}
          </p>
          <p>
            Không thấy ứng dụng mail mở ra? Chép nội dung rồi gửi tới <span className="whitespace-nowrap text-ink">{AUTHOR.email}</span>.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className={BTN_PRIMARY} onClick={closePanel}>
            Xong
          </button>
          <button type="button" className={BTN_QUIET} onClick={async () => setCopied(await copy(opened.body))}>
            {copied ? "Đã chép" : "Chép nội dung"}
          </button>
          <button type="button" className={BTN_QUIET} onClick={() => setOpened(null)}>
            Viết lại
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog key="edit" title={target ? "Báo sai sử" : "Góp ý"} onClose={closePanel}>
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
          {target ? "Chỗ nào chưa đúng? Có nguồn sử liệu thì ghi kèm giúp mình." : "Bạn muốn sửa hay thêm điều gì?"}
        </label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={FEEDBACK_MAX_CHARS}
          className="mt-2 w-full resize-y rounded-md border border-line bg-paper/70 px-3 py-2.5 text-base leading-snug text-ink focus:border-cinnabar"
        />
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-faint">Góp ý gửi từ hộp thư của bạn, nên người nhận thấy địa chỉ mail của bạn.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="submit" className={BTN_PRIMARY} disabled={!text.trim()}>
            Mở mail để gửi
          </button>
          <button type="button" className={BTN_QUIET} onClick={closePanel}>
            Đóng
          </button>
        </div>
      </form>
    </Dialog>
  );
}
