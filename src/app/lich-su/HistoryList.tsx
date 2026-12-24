"use client";

import { useCallback, useEffect, useState } from "react";
import { TransitionLink } from "@/components/motion/PageTransition";
import { Portrait } from "@/components/Portrait";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "@/components/topbar/Dialog";
import { LegacyImportDialog } from "@/components/topbar/LegacyImportDialog";
import { loginHref } from "@/lib/authProtocol";
import { getCharacter } from "@/lib/characters";
import { OPEN_LATEST_EVENT } from "@/lib/client/events";
import { deleteConversation, listHistory, type HistoryItem } from "@/lib/client/historyStore";
import { legacyDeclined, legacyItems, type LegacyItem } from "@/lib/client/legacyHistory";

const LINK = "text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar";
const goLogin = () => window.location.assign(loginHref("/lich-su"));

/** "Hôm nay, 14:05", "Hôm qua, 9:30", "20/12/2026, 9:30". */
function when(ms: number): string {
  const d = new Date(ms);
  const time = new Intl.DateTimeFormat("vi-VN", { hour: "numeric", minute: "2-digit" }).format(d);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 86400_000);
  if (diff === 0) return `Hôm nay, ${time}`;
  if (diff === 1) return `Hôm qua, ${time}`;
  return `${new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d)}, ${time}`;
}

export function HistoryList() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [asking, setAsking] = useState<HistoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [legacy, setLegacy] = useState<LegacyItem[]>([]);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    const r = await listHistory();
    if (r.source === "auth") {
      goLogin();
      return;
    }
    setItems(r.items);
    setOffline(r.source === "local");
    // Lịch sử cũ đã từng từ chối: vẫn đưa lên được từ đây.
    setLegacy(legacyDeclined() ? legacyItems() : []);
  }, []);

  useEffect(() => {
    void load();
    const again = () => void load();
    window.addEventListener(OPEN_LATEST_EVENT, again);
    return () => window.removeEventListener(OPEN_LATEST_EVENT, again);
  }, [load]);

  const remove = async () => {
    if (!asking) return;
    setDeleting(true);
    setDeleteError(false);
    const r = await deleteConversation(asking.id);
    setDeleting(false);
    if (r === "auth") {
      goLogin();
      return;
    }
    if (r === "error") {
      setDeleteError(true);
      return;
    }
    setItems((list) => list?.filter((c) => c.id !== asking.id) ?? null);
    setAsking(null);
  };

  return (
    <div className="mt-6">
      {offline && (
        <p role="status" className="status-line mb-4 rounded bg-paper-deep/70 px-3 py-2 text-[15px] text-ink-soft">
          Chưa tải được danh sách từ máy chủ, dưới đây chỉ là các cuộc còn nhớ ở máy này.{" "}
          <button type="button" className={LINK} onClick={() => void load()}>
            Tải lại
          </button>
        </p>
      )}

      {items === null ? (
        <p role="status" className="py-6 text-[15px] text-ink-faint">
          Đang tải lịch sử…
        </p>
      ) : items.length === 0 ? (
        <p className="py-4 text-[16px] leading-relaxed text-ink-soft">
          Chưa có cuộc trò chuyện nào.{" "}
          <TransitionLink href="/" className={LINK}>
            Chọn một người để hỏi chuyện
          </TransitionLink>
          .
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((c) => {
            const character = getCharacter(c.characterId);
            if (!character) return null;
            return (
              <li key={c.id} className="relative flex items-center gap-3 py-3 transition-colors hover:bg-paper-deep/40 sm:gap-4">
                <Portrait character={character} face className="h-14 w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-[16px] leading-snug text-ink">
                    {/* Link kéo giãn: bấm chỗ nào trên dòng cũng mở cuộc, trừ nút Xóa. */}
                    <TransitionLink href={`/tro-chuyen/${c.characterId}?c=${c.id}`} className="after:absolute after:inset-0 after:content-['']">
                      {c.title}
                    </TransitionLink>
                  </h2>
                  <p className="mt-1 text-[14px] text-ink-faint">
                    <span className="text-cinnabar">{character.name}</span> · {when(c.updatedAt)}
                    {c.turns > 1 && <> · {c.turns} câu hỏi</>}
                    {c.unsaved && <> · còn lượt chưa lưu</>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(false);
                    setAsking(c);
                  }}
                  aria-label={`Xóa cuộc trò chuyện: ${c.title}`}
                  className="relative z-10 min-h-11 shrink-0 rounded-md px-3 text-[14px] text-ink-soft transition-colors hover:bg-paper-deep hover:text-cinnabar"
                >
                  Xóa
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {legacy.length > 0 && (
        <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">
          Trình duyệt này còn lịch sử cũ chưa nằm trong tài khoản.{" "}
          <button type="button" className={LINK} onClick={() => setImporting(true)}>
            Đưa lên tài khoản
          </button>
        </p>
      )}

      {importing && (
        <LegacyImportDialog
          items={legacy}
          onClose={() => {
            setImporting(false);
            void load();
          }}
        />
      )}
      {asking && (
        <Dialog title="Xóa cuộc trò chuyện này?" onClose={() => setAsking(null)} busy={deleting}>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Cuộc với {getCharacter(asking.characterId)?.name}, bắt đầu bằng “{asking.title}”, sẽ bị xóa khỏi tài khoản ở mọi máy. Không khôi phục
            được.
          </p>
          {deleteError && (
            <p role="alert" className="mt-3 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
              Máy chủ chưa trả lời nên cuộc này chưa bị xóa. Đợi một lát rồi thử lại.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className={BTN_QUIET} onClick={() => setAsking(null)} disabled={deleting}>
              Giữ lại
            </button>
            <button type="button" className={BTN_PRIMARY} onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Đang xóa…" : "Xóa cuộc này"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
