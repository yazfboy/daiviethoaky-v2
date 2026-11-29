"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MediaCredit } from "@/components/MediaCredit";
import { MediaViewer } from "@/components/MediaViewer";
import { VideoCredit, VideoStage, VideoThumb, VideoUnavailable, type SegmentStatus } from "@/components/VideoIllustration";
import type { ImageMedia, VideoClip } from "@/lib/media/types";
import { videoNatureLabel, watchUrl } from "@/lib/media/video";
import { imageSrcSet, imageUrl, natureLabel, PANEL_SIZES, PANEL_WIDTHS } from "@/lib/media/urls";

/**
 * Vùng minh họa: ảnh tư liệu (Phase 3) hoặc đoạn video (Phase 4) do AI Đạo diễn chọn, kèm nhãn loại, chú thích, nguồn.
 * - Máy tính (>= md): cột bên phải, cao theo khung chat.
 * - Điện thoại: dải cao cố định phía trên lời thoại (ảnh nhỏ + một dòng chú thích), chạm để xem bản lớn.
 *   Dải không đổi chiều cao nên ảnh hiện ra không đẩy lời thoại hay ô nhập. Bấm phát video thì dải mở thêm khung 16:9
 *   ngay bên dưới (lời thoại co lại, vẫn đọc được; ô nhập giữ chỗ cũ), có nút thu gọn.
 * Ảnh hỏng link thì ẩn hẳn (báo lên qua onBroken), không để khung vỡ. Video lỗi (bị gỡ, chặn nhúng, phát lỗi) thì
 * báo lên qua onVideoBroken và hiện ảnh của lượt (nếu có) kèm một dòng ngắn và link mở video gốc.
 * Mỗi lúc chỉ có một trình phát; đổi minh họa đang hiện (khóa mediaKey) là trình phát bị gỡ, video dừng ngay.
 */
export function IllustrationPanel({
  image,
  video = null,
  videoBroken = false,
  mediaKey = "",
  seeking,
  seekingVideo = false,
  earlier,
  onBroken,
  onVideoBroken,
}: {
  /** Ảnh đang hiện (null: chưa có). Khi có video thì đây là ảnh dự phòng của cùng lượt. */
  image: ImageMedia | null;
  /** Đoạn video đang hiện (chỉ khi công tắc video bật). */
  video?: VideoClip | null;
  /** Video này đã lỗi trong phiên (hiện phương án dự phòng). */
  videoBroken?: boolean;
  /** Định danh minh họa đang hiện (vd mã lượt đáp): đổi khóa thì trình phát bị gỡ. */
  mediaKey?: string;
  /** Đạo diễn đang tìm tư liệu cho lượt mới. */
  seeking: boolean;
  /** Đang tìm và cắt đoạn video cho lượt mới. */
  seekingVideo?: boolean;
  /** Minh họa đang hiện thuộc một lượt hỏi trước, không phải lượt mới nhất. */
  earlier: boolean;
  onBroken: (id: string) => void;
  onVideoBroken?: (videoId: string) => void;
}) {
  const [viewing, setViewing] = useState<ImageMedia | null>(null);

  // Trạng thái trình phát, gắn với đúng một minh họa (khóa). Khóa đổi thì coi như không phát nữa.
  const videoKey = video && !videoBroken ? `${mediaKey}|${video.videoId}|${video.start}|${video.end}` : "";
  const [play, setPlay] = useState<{ key: string; where: "desktop" | "mobile"; phase: "playing" | "ended" } | null>(null);
  const active = play && play.key === videoKey ? play : null;
  // Minh họa đổi (đổi lượt, tắt công tắc, đổi nhân vật): xóa hẳn trạng thái đang phát, để khi quay lại lượt cũ hay bật
  // lại công tắc chỉ hiện ảnh xem trước và nút phát, không tự phát lại có tiếng.
  useEffect(() => {
    setPlay((p) => (p && p.key !== videoKey ? null : p));
  }, [videoKey]);

  // Đổi qua lại giữa bố cục điện thoại và máy tính (xoay máy, kéo cửa sổ) thì dừng video, tránh trình phát chạy ngầm.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const stop = () => setPlay(null);
    mq.addEventListener("change", stop);
    return () => mq.removeEventListener("change", stop);
  }, []);

  const startPlay = (where: "desktop" | "mobile") => setPlay({ key: videoKey, where, phase: "playing" });
  const onStatus = (s: SegmentStatus) => {
    if (!video) return;
    if (s === "error") {
      setPlay(null);
      onVideoBroken?.(video.videoId);
    } else {
      setPlay((p) => (p && p.key === videoKey ? { ...p, phase: "ended" } : p));
    }
  };

  const showVideo = !!video && !videoBroken;
  const notice: ReactNode = video && videoBroken ? <VideoUnavailable clip={video} /> : null;

  const imgProps = image
    ? {
        src: imageUrl(image, 500),
        srcSet: imageSrcSet(image, PANEL_WIDTHS),
        sizes: PANEL_SIZES,
        alt: image.caption,
        referrerPolicy: "no-referrer" as const,
        decoding: "async" as const,
        onError: () => onBroken(image.id),
      }
    : null;

  const seekingLine = (text: string) => (
    <p className="text-xs text-ink-faint italic" role="status">
      {text}
      <span className="thinking-dot inline-block">.</span>
      <span className="thinking-dot inline-block">.</span>
      <span className="thinking-dot inline-block">.</span>
    </p>
  );
  const seekingText = seeking ? "Đang tìm tư liệu" : seekingVideo ? "Đang tìm đoạn video" : "";

  // ───────────── Điện thoại ─────────────
  let mobile: ReactNode;
  if (showVideo && video) {
    const playingHere = active?.where === "mobile" && active.phase === "playing";
    mobile = (
      <>
        <div className="flex h-14 items-center gap-3 bg-paper-deep/50 px-4">
          <VideoThumb clip={video} className="h-11 w-[78px] shrink-0 rounded border border-line" />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[11px] leading-tight font-semibold text-cinnabar">
              {seekingText ? `${seekingText}…` : videoNatureLabel(video.nature)}
            </span>
            <span className="block truncate text-xs text-ink-soft">{video.caption}</span>
          </span>
          {!video.embeddable ? (
            <a
              href={watchUrl(video.videoId, video.start)}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-xs font-medium text-cinnabar underline underline-offset-2"
            >
              Xem trên YouTube
            </a>
          ) : playingHere || active?.where === "mobile" ? (
            <button
              type="button"
              onClick={() => setPlay(null)}
              className="shrink-0 text-xs font-medium text-cinnabar underline underline-offset-2"
            >
              Thu gọn
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startPlay("mobile")}
              className="shrink-0 text-xs font-medium text-cinnabar underline underline-offset-2"
            >
              Phát
            </button>
          )}
        </div>
        {active?.where === "mobile" && (
          <div className="border-t border-line bg-scroll/60">
            <div className="aspect-video max-h-[45dvh] w-full">
              <VideoStage clip={video} playing={active.phase === "playing"} ended={active.phase === "ended"} onPlay={() => startPlay("mobile")} onStatus={onStatus} />
            </div>
            <VideoCredit clip={video} compact className="px-4 py-1.5" />
          </div>
        )}
      </>
    );
  } else {
    mobile = (
      <div className="flex h-14 items-center gap-3 bg-paper-deep/50 px-4">
        {image && imgProps ? (
          <button
            type="button"
            onClick={() => setViewing(image)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
            aria-label={`Xem tư liệu: ${image.caption}`}
          >
            <img {...imgProps} alt="" className="h-11 w-11 shrink-0 rounded border border-line object-cover" />
            <span className="min-w-0 flex-1">
              {/* Nhãn loại ảnh được xuống 2 dòng để không bị cắt mất ý "không phải chân dung thật". */}
              <span className="line-clamp-2 text-[11px] leading-tight font-semibold text-cinnabar">
                {seekingText ? `${seekingText}…` : notice ? "Video không phát được, hiện ảnh tư liệu" : natureLabel(image)}
              </span>
              <span className="block truncate text-xs text-ink-soft">{image.caption}</span>
            </span>
            <span className="shrink-0 text-xs font-medium text-cinnabar underline underline-offset-2">Xem</span>
          </button>
        ) : notice ? (
          <div className="min-w-0 flex-1">{notice}</div>
        ) : seekingText ? (
          seekingLine(seekingText)
        ) : (
          <p className="text-xs text-ink-faint">Tư liệu minh họa sẽ hiện ở đây khi có.</p>
        )}
      </div>
    );
  }

  // ───────────── Máy tính ─────────────
  let desktop: ReactNode;
  if (showVideo && video) {
    desktop = (
      <>
        <div className="aspect-video min-h-[200px] w-full shrink-0">
          <VideoStage
            clip={video}
            playing={active?.where === "desktop" && active.phase === "playing"}
            ended={active?.where === "desktop" && active.phase === "ended"}
            onPlay={() => startPlay("desktop")}
            onStatus={onStatus}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-line px-4 py-3">
          {seekingText && <div className="mb-2">{seekingLine(seekingText)}</div>}
          {earlier && !seekingText && <p className="mb-1 text-[11px] text-ink-faint italic">Video của một lượt hỏi trước</p>}
          <VideoCredit clip={video} />
        </div>
      </>
    );
  } else if (image && imgProps) {
    desktop = (
      <>
        <button
          type="button"
          onClick={() => setViewing(image)}
          className="group relative flex min-h-0 flex-1 items-center justify-center bg-ink/85"
          aria-label="Xem ảnh bản lớn"
        >
          <img {...imgProps} className="max-h-full w-full object-contain" />
          <span className="absolute right-2 bottom-2 rounded bg-scroll/90 px-2 py-0.5 text-[11px] text-ink-soft opacity-80 group-hover:opacity-100">
            Bấm để xem bản lớn
          </span>
        </button>
        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-line px-4 py-3">
          {seekingText && <div className="mb-2">{seekingLine(seekingText)}</div>}
          {notice && <div className="mb-2">{notice}</div>}
          {earlier && !seekingText && <p className="mb-1 text-[11px] text-ink-faint italic">Ảnh của một lượt hỏi trước</p>}
          <MediaCredit image={image} />
        </div>
      </>
    );
  } else {
    desktop = (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <span aria-hidden className="font-display text-5xl text-gold/60">
          ❀
        </span>
        <p className="font-display mt-3 text-lg font-semibold text-ink-soft">Vùng minh họa</p>
        {notice ? (
          <div className="mt-2">{notice}</div>
        ) : seekingText ? (
          <div className="mt-2">{seekingLine(seekingText)}</div>
        ) : (
          <p className="mt-1 text-sm text-ink-faint">Khi câu chuyện nhắc tới trận đánh, di tích hay văn bản có tư liệu, ảnh sẽ hiện ở đây.</p>
        )}
      </div>
    );
  }

  return (
    <aside aria-label="Vùng minh họa" data-slot="illustration" className="shrink-0 border-b border-line md:w-80 md:border-b-0 lg:w-96">
      {/* Điện thoại */}
      <div className="md:hidden">{mobile}</div>

      {/* Máy tính */}
      <div className="hidden h-full flex-col overflow-hidden rounded-lg border border-line bg-scroll/60 md:flex">{desktop}</div>

      <MediaViewer image={viewing} onClose={() => setViewing(null)} />
    </aside>
  );
}
