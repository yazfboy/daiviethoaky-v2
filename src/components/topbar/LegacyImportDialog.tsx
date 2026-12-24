"use client";

import { useState } from "react";
import { OPEN_LATEST_EVENT } from "@/lib/client/events";
import { declineLegacy, importLegacy, type LegacyItem } from "@/lib/client/legacyHistory";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "./Dialog";

/** Hỏi có đưa lịch sử cũ trong trình duyệt lên tài khoản không (Phase 12). Từ chối thì không gửi gì lên máy chủ. */
export function LegacyImportDialog({ items, onClose }: { items: LegacyItem[]; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setError(null);
    const r = await importLegacy();
    setBusy(false);
    if (r === "ok") {
      onClose();
      window.dispatchEvent(new Event(OPEN_LATEST_EVENT));
      return;
    }
    setError(
      r === "full"
        ? "Tài khoản đã đủ số lượt lưu tối đa. Xóa bớt cuộc cũ ở trang Lịch sử rồi thử lại."
        : r === "auth"
          ? "Phiên đăng nhập đã hết. Bạn đăng nhập lại rồi thử lại nhé."
          : "Chưa đưa lên hết được vì máy chủ đang bận. Lịch sử cũ vẫn còn ở máy này, bấm lại để đưa tiếp.",
    );
  };
  const decline = () => {
    declineLegacy();
    onClose();
  };

  return (
    <Dialog title="Đưa lịch sử cũ lên tài khoản?" onClose={decline} busy={busy}>
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
        <p>Trình duyệt này còn các cuộc trò chuyện từ trước khi có tài khoản:</p>
        <ul className="list-disc space-y-1 pl-6">
          {items.map((i) => (
            <li key={i.characterId}>
              {i.name}, {i.turns} câu hỏi
            </li>
          ))}
        </ul>
        <p>Đưa lên thì bạn đọc lại và trò chuyện tiếp được ở máy khác. Không đưa thì không có gì được gửi đi.</p>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={BTN_PRIMARY} onClick={() => void accept()} disabled={busy}>
          {busy ? "Đang đưa lên…" : "Đưa lên tài khoản"}
        </button>
        <button type="button" className={BTN_QUIET} onClick={decline} disabled={busy}>
          Không đưa
        </button>
      </div>
    </Dialog>
  );
}
