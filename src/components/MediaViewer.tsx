"use client";

import { lazy, Suspense, useEffect, useRef } from "react";
import { MediaCredit, PaintingCredit } from "@/components/MediaCredit";
import { paintingUrl } from "@/lib/media/painting";
import type { ImageMedia, PaintingRef } from "@/lib/media/types";
import { imageSrcSet, imageUrl, VIEWER_SIZES, VIEWER_WIDTHS } from "@/lib/media/urls";

/** Sa bàn đang xem ở khung minh họa (Phase 8): mở lớn đúng trận, đúng giai đoạn. */
export interface SaBanView {
  kind: "sa-ban";
  turn: string;
  battle: string;
  stage: string;
}

export type ViewableMedia = ImageMedia | PaintingRef | SaBanView;

// Chunk riêng, chỉ tải khi mở sa bàn bản lớn.
const SaBanViewer = lazy(() => import("@/components/saBan/SaBanViewer"));

/**
 * Xem ảnh tư liệu, tranh AI hoặc sa bàn bản lớn bằng <dialog> sẵn có của trình duyệt (Esc để đóng, bấm ra ngoài để
 * đóng). Chỉ mở khi người dùng bấm, nên không che lời thoại lúc bình thường. Sa bàn: đổi giai đoạn ở đây thì khung
 * minh họa cũng đổi theo (onSaBanStage).
 */
export function MediaViewer({
  media,
  onClose,
  onSaBanStage,
}: {
  media: ViewableMedia | null;
  onClose: () => void;
  onSaBanStage?: (turn: string, stage: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const saBan = media?.kind === "sa-ban";

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (media && !d.open) d.showModal();
    if (!media && d.open) d.close();
  }, [media]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // Bấm vào nền mờ (ngoài khung) thì đóng.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      aria-label={
        media?.kind === "painting" ? "Xem tranh minh họa bản lớn" : saBan ? "Xem sa bàn bản lớn" : "Xem tư liệu bản lớn"
      }
      className={`m-auto overflow-hidden rounded-lg border border-line bg-scroll p-0 text-ink shadow-xl backdrop:bg-ink/70 ${
        saBan
          ? "h-[min(94dvh,58rem)] max-h-none w-[min(82rem,96vw)] max-w-none max-md:h-dvh max-md:w-screen max-md:rounded-none max-md:border-0"
          : "max-h-[94dvh] w-[min(56rem,94vw)]"
      }`}
    >
      {media?.kind === "sa-ban" && (
        <Suspense fallback={<p className="grid h-full place-items-center text-sm text-ink-soft">Đang mở sa bàn</p>}>
          <SaBanViewer
            turn={media.turn}
            battle={media.battle}
            stage={media.stage}
            onStage={onSaBanStage ?? (() => {})}
            onClose={() => ref.current?.close()}
          />
        </Suspense>
      )}
      {media && media.kind !== "sa-ban" && (
        <div className="flex max-h-[94dvh] flex-col">
          <div className="flex min-h-0 flex-1 items-center justify-center bg-ink/90">
            {media.kind === "painting" ? (
              <img
                src={paintingUrl(media.id)}
                alt={media.caption}
                decoding="async"
                className="max-h-[70dvh] w-auto max-w-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <img
                src={imageUrl(media, 960)}
                srcSet={imageSrcSet(media, VIEWER_WIDTHS)}
                sizes={VIEWER_SIZES}
                alt={media.caption}
                referrerPolicy="no-referrer"
                decoding="async"
                className="max-h-[70dvh] w-auto max-w-full object-contain"
                onError={(e) => {
                  // Bản lớn lỗi thì ẩn ảnh, vẫn giữ chú thích và nguồn.
                  e.currentTarget.style.display = "none";
                }}
              />
            )}
          </div>
          <div className="flex items-start gap-3 overflow-y-auto px-4 py-3">
            {media.kind === "painting" ? (
              <PaintingCredit painting={media} className="min-w-0 flex-1" />
            ) : (
              <MediaCredit image={media} className="min-w-0 flex-1" />
            )}
            <button
              type="button"
              autoFocus
              onClick={() => ref.current?.close()}
              className="shrink-0 rounded-md border border-line px-3 py-1.5 text-sm text-ink-soft hover:bg-paper-deep"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
