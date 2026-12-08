"use client";

import { useEffect, useId, useRef } from "react";
import { inertOthers } from "@/lib/client/consent";

/**
 * Tờ thiếp "Đôi lời trước khi trò chuyện" (Phase 7): xác nhận 18+ kèm thông báo dữ liệu.
 * - mode "ask": lần đầu vào màn chat; chỉ đóng bằng "Tôi đủ 18 tuổi, vào trò chuyện" hoặc "Quay về", Esc không đóng.
 * - mode "read": xem lại thông báo từ link "Về dữ liệu trò chuyện"; nút "Đã hiểu", Esc đóng được.
 * - ssrGate: bản dựng sẵn trên server cho màn chat; CSS ẩn đi nếu script đầu trang thấy đã xác nhận (không chớp).
 */
export function ConsentDialog({
  mode,
  onAccept,
  onDecline,
  onClose,
  ssrGate = false,
  busy = false,
}: {
  mode: "ask" | "read";
  onAccept?: () => void;
  onDecline?: () => void;
  onClose?: () => void;
  ssrGate?: boolean;
  busy?: boolean;
}) {
  const titleId = useId();
  const bodyId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  // Giữ hàm đóng mới nhất mà không chạy lại hiệu ứng (tránh kéo con trỏ về nút mỗi lần trang vẽ lại).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Khóa phần còn lại của trang, đưa con trỏ vào nút chính, giữ Tab trong tờ thiếp.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || ssrGate) return;
    const undo = inertOthers(sheet.parentElement ?? sheet);
    const before = document.activeElement as HTMLElement | null;
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "read") {
        e.preventDefault();
        closeRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(sheet.querySelectorAll<HTMLElement>("button, a[href]")).filter((el) => !el.hasAttribute("disabled"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      undo();
      before?.focus?.();
    };
  }, [mode, ssrGate]);

  return (
    <div className={`consent-veil ${ssrGate ? "consent-gate-ssr" : ""}`}>
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="consent-sheet frame-double relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-lg bg-scroll px-5 py-6 text-ink sm:px-8 sm:py-7"
      >
        <span aria-hidden className="seal seal-vuong absolute top-4 right-4 h-9 w-9 text-[13px] sm:top-5 sm:right-5">
          Cẩn
        </span>
        <h2 id={titleId} className="font-display pr-12 text-2xl leading-tight text-cinnabar-deep sm:text-[1.7rem]">
          Đôi lời trước khi trò chuyện
        </h2>
        <div id={bodyId} className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-soft">
          <p>
            Các nhân vật ở đây do AI nhập vai theo sử liệu. Lời họ nói có thể sai, gặp chi tiết quan trọng bạn nên tra lại
            sách sử.
          </p>
          <p>
            Những gì bạn gõ được gửi tới Gemini, dịch vụ AI miễn phí của Google. Ở gói miễn phí, Google có thể dùng nội dung
            này để cải tiến sản phẩm của họ, nên bạn{" "}
            <strong className="font-semibold text-ink">đừng gõ họ tên, số điện thoại, địa chỉ hay chuyện riêng tư</strong>.
          </p>
          <p>
            Giọng đọc nhân vật do AI tạo. Khi bạn bật giọng đọc, lời đáp của nhân vật được gửi tới Google Gemini TTS (dịch vụ
            chuyển chữ thành tiếng của Google) để đọc thành tiếng.
          </p>
          <p>Lịch sử trò chuyện chỉ nằm trong trình duyệt này, máy chủ không lưu lại.</p>
          <p>Chân dung là tranh minh họa, không phải chân dung thật.</p>
          <p className="text-ink">Trang dành cho người từ 18 tuổi trở lên.</p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {mode === "ask" ? (
            <>
              <button
                ref={firstRef}
                type="button"
                onClick={onAccept}
                disabled={busy}
                className="min-h-11 rounded-md bg-cinnabar px-4 text-sm font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.97] disabled:opacity-60"
              >
                Tôi đủ 18 tuổi, vào trò chuyện
              </button>
              <button
                type="button"
                onClick={onDecline}
                className="min-h-11 rounded-md px-4 text-sm text-ink-soft transition hover:bg-paper-deep active:scale-[0.97]"
              >
                Quay về
              </button>
            </>
          ) : (
            <button
              ref={firstRef}
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-md bg-cinnabar px-5 text-sm font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.97]"
            >
              Đã hiểu
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
