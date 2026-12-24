"use client";

import { useEffect, useState } from "react";
import { TransitionLink } from "@/components/motion/PageTransition";
import { Portrait } from "@/components/Portrait";
import { BTN_PRIMARY, BTN_QUIET, Dialog } from "@/components/topbar/Dialog";
import { getCharacter } from "@/lib/characters";
import { adoptOldHistory, deleteConversation, listHistory, onConversationGone, type HistoryItem } from "@/lib/client/historyStore";

const LINK = "text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar";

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
  const [asking, setAsking] = useState<HistoryItem | null>(null);

  useEffect(() => {
    adoptOldHistory();
    const load = () => setItems(listHistory());
    load();
    // Vừa xóa, xóa ở thẻ khác, hoặc quay lại thẻ này sau khi trò chuyện ở thẻ khác.
    const off = onConversationGone(load);
    document.addEventListener("visibilitychange", load);
    return () => {
      off();
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  return (
    <div className="mt-3">
      <p className="text-[15px] leading-relaxed text-ink-soft">Lịch sử chỉ nằm trong trình duyệt của máy này, sang máy khác không xem được.</p>

      {items === null ? (
        <div className="min-h-40" aria-busy="true" />
      ) : items.length === 0 ? (
        <p className="py-6 text-[16px] leading-relaxed text-ink-soft">
          Chưa có cuộc trò chuyện nào trên máy này.{" "}
          <TransitionLink href="/" className={LINK}>
            Chọn một người để hỏi chuyện
          </TransitionLink>
          .
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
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
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAsking(c)}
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

      {asking && (
        <Dialog title="Xóa cuộc trò chuyện này?" onClose={() => setAsking(null)}>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Cuộc với {getCharacter(asking.characterId)?.name}, bắt đầu bằng “{asking.title}”, sẽ bị xóa khỏi máy này. Không khôi phục được.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className={BTN_QUIET} onClick={() => setAsking(null)}>
              Giữ lại
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={() => {
                deleteConversation(asking.id);
                setAsking(null);
              }}
            >
              Xóa cuộc này
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
