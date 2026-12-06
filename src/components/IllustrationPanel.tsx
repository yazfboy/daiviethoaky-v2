"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { memo, useEffect, useState, type ReactNode } from "react";
import { PulseStar } from "@/components/motion/DrumStar";
import { Emblem } from "@/components/home/Emblem";
import type { CharacterId } from "@/lib/characters";
import { HOME_PANELS } from "@/lib/ui/homeCopy";
import { MediaCredit, PaintingCredit } from "@/components/MediaCredit";
import { MediaViewer, type ViewableMedia } from "@/components/MediaViewer";
import { VideoCredit, VideoStage, VideoThumb, VideoUnavailable, type SegmentStatus } from "@/components/VideoIllustration";
import { PAINTING_LABEL, paintingUrl } from "@/lib/media/painting";
import type { ImageMedia, PaintingRef, VideoClip } from "@/lib/media/types";
import { videoNatureLabel, watchUrl } from "@/lib/media/video";
import { imageSrcSet, imageUrl, natureLabel, PANEL_SIZES, PANEL_WIDTHS } from "@/lib/media/urls";

/**
 * Vùng minh họa: ảnh tư liệu (Phase 3), đoạn video (Phase 4) hoặc tranh cổ phong do AI vẽ dự phòng (Phase 5).
 * Thứ tự ưu tiên hiển thị trong một lượt: video (khi công tắc bật và không lỗi) → ảnh tư liệu → tranh AI → trống.
 * - Máy tính (>= md): cột bên phải, cao theo khung chat.
 * - Điện thoại: dải gọn phía trên lời thoại (không che lời thoại hay ô nhập), chạm để xem bản lớn.
 * Ảnh/tranh hỏng link thì ẩn hẳn (báo lên qua onBroken / onPaintingBroken), không để khung vỡ.
 */
// memo: màn chat render lại mỗi lần gõ phím; khung minh họa chỉ vẽ lại khi tư liệu hay trạng thái tìm đổi.
export const IllustrationPanel = memo(function IllustrationPanel({
  image,
  painting = null,
  video = null,
  videoBroken = false,
  mediaKey = "",
  seeking,
  seekingVideo = false,
  seekingPainting = false,
  earlier,
  onBroken,
  onPaintingBroken,
  onVideoBroken,
  character,
  limitNotice = null,
}: {
  /** Ảnh tư liệu đang hiện (null: chưa có). Khi có video thì đây là ảnh dự phòng của cùng lượt. */
  image: ImageMedia | null;
  /** Tranh AI vẽ dự phòng đang hiện (chỉ dùng khi không có ảnh tư liệu, hoặc chờ video). */
  painting?: PaintingRef | null;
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
  /** Đang vẽ tranh AI dự phòng cho lượt mới. */
  seekingPainting?: boolean;
  /** Minh họa đang hiện thuộc một lượt hỏi trước, không phải lượt mới nhất. */
  earlier: boolean;
  onBroken: (id: string) => void;
  onPaintingBroken?: (id: string) => void;
  onVideoBroken?: (videoId: string) => void;
  /** Nhân vật đang trò chuyện: dùng cho trạng thái đầu của khung minh họa. */
  character?: { id: CharacterId; name: string };
  /** Lời báo minh họa tạm nghỉ vì vượt giới hạn tần suất, kèm thời gian chờ (Phase 7). */
  limitNotice?: string | null;
}) {
  const [viewing, setViewing] = useState<ViewableMedia | null>(null);
  // Giảm chuyển động: minh họa đổi tức thì, không mở cuộn.
  const reduce = useReducedMotion();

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

  const paintingProps =
    !image && painting
      ? {
          src: paintingUrl(painting.id),
          alt: painting.caption,
          decoding: "async" as const,
          onError: () => onPaintingBroken?.(painting.id),
        }
      : null;

  const seekingLine = (text: string) => (
    <p className="flex items-center gap-2.5 text-[13px] text-ink-soft" role="status">
      <PulseStar size={20} className="text-cinnabar" />
      {text}
    </p>
  );
  // Khóa của minh họa đang hiện: đổi khóa thì minh họa mới "mở cuộn" ra, minh họa cũ mờ đi.
  const visualKey = showVideo && video ? `v|${videoKey}` : image ? `i|${image.id}` : painting ? `p|${painting.id}` : "empty";
  const seekingText = seeking
    ? "Đang tìm tư liệu"
    : seekingPainting
      ? "Đang vẽ tranh minh họa"
      : seekingVideo
        ? "Đang tìm đoạn video"
        : "";

  const panelInfo = character ? HOME_PANELS[character.id] : null;

  // ───────────── Điện thoại ─────────────
  let mobile: ReactNode;
  if (showVideo && video) {
    const playingHere = active?.where === "mobile" && active.phase === "playing";
    mobile = (
      <>
        <div className="flex h-14 items-center gap-3 bg-paper-deep/50 px-4">
          <VideoThumb clip={video} className="h-11 w-[78px] shrink-0 rounded border border-line" />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-xs leading-tight font-semibold text-cinnabar">
              {seekingText ? `${seekingText}…` : videoNatureLabel(video.nature)}
            </span>
            <span className="block truncate text-xs text-ink-soft">{video.caption}</span>
          </span>
          {!video.embeddable ? (
            <a
              href={watchUrl(video.videoId, video.start)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center px-1 text-[13px] font-medium text-cinnabar underline underline-offset-2"
            >
              Xem trên YouTube
            </a>
          ) : playingHere || active?.where === "mobile" ? (
            <button
              type="button"
              onClick={() => setPlay(null)}
              className="inline-flex min-h-11 shrink-0 items-center px-1 text-[13px] font-medium text-cinnabar underline underline-offset-2"
            >
              Thu gọn
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startPlay("mobile")}
              className="inline-flex min-h-11 shrink-0 items-center px-1 text-[13px] font-medium text-cinnabar underline underline-offset-2"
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
      <div className="flex min-h-14 items-center gap-3 bg-paper-deep/50 px-4 py-1.5">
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
              <span className="line-clamp-2 text-xs leading-tight font-semibold text-cinnabar">
                {seekingText ? `${seekingText}…` : notice ? "Video không phát được, hiện ảnh tư liệu" : natureLabel(image)}
              </span>
              <span className="block truncate text-xs text-ink-soft">{image.caption}</span>
            </span>
            <span className="shrink-0 text-[13px] font-medium text-cinnabar underline underline-offset-2">Xem</span>
          </button>
        ) : painting && paintingProps ? (
          <button
            type="button"
            onClick={() => setViewing(painting)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
            aria-label={`Xem tranh minh họa: ${painting.caption}`}
          >
            <img {...paintingProps} alt="" className="h-11 w-11 shrink-0 rounded border border-line object-cover" />
            <span className="min-w-0 flex-1">
              {/* Nhãn bắt buộc của tranh AI luôn hiện đủ chữ ở khung nhỏ 375px (không bị cắt hay bị thay bằng chữ chờ). */}
              <span className="block text-xs leading-tight font-semibold text-cinnabar">{PAINTING_LABEL}</span>
              <span className="block truncate text-xs text-ink-soft">{painting.caption}</span>
              {seekingText && <span className="block text-xs text-ink-faint">{seekingText}…</span>}
            </span>
            <span className="shrink-0 text-[13px] font-medium text-cinnabar underline underline-offset-2">Xem</span>
          </button>
        ) : notice ? (
          <div className="min-w-0 flex-1">{notice}</div>
        ) : seekingText ? (
          seekingLine(seekingText)
        ) : (
          <p className="text-[13px] text-ink-faint">Có ảnh hay video hợp câu chuyện thì sẽ hiện ở dải này.</p>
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
          {earlier && !seekingText && <p className="mb-1 text-xs text-ink-faint italic">Video này đi kèm một câu hỏi trước</p>}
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
          <span className="absolute right-2 bottom-2 rounded bg-scroll/95 px-2 py-0.5 text-xs text-ink-soft">
            Xem bản lớn
          </span>
        </button>
        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-line px-4 py-3">
          {seekingText && <div className="mb-2">{seekingLine(seekingText)}</div>}
          {notice && <div className="mb-2">{notice}</div>}
          {earlier && !seekingText && <p className="mb-1 text-xs text-ink-faint italic">Ảnh này đi kèm một câu hỏi trước</p>}
          <MediaCredit image={image} />
        </div>
      </>
    );
  } else if (painting && paintingProps) {
    desktop = (
      <>
        <button
          type="button"
          onClick={() => setViewing(painting)}
          className="group relative flex min-h-0 flex-1 items-center justify-center bg-ink/85"
          aria-label="Xem tranh minh họa bản lớn"
        >
          <img {...paintingProps} className="max-h-full w-full object-contain" />
          <span className="absolute right-2 bottom-2 rounded bg-scroll/95 px-2 py-0.5 text-xs text-ink-soft">
            Xem bản lớn
          </span>
        </button>
        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-line px-4 py-3">
          {seekingText && <div className="mb-2">{seekingLine(seekingText)}</div>}
          {notice && <div className="mb-2">{notice}</div>}
          {earlier && !seekingText && <p className="mb-1 text-xs text-ink-faint italic">Tranh này đi kèm một câu hỏi trước</p>}
          <PaintingCredit painting={painting} />
        </div>
      </>
    );
  } else {
    desktop = (
      <div className="flex flex-1 flex-col items-center justify-center px-7 py-6 text-center">
        {panelInfo && <Emblem kind={panelInfo.emblem} className="w-28 text-gold/70" />}
        {panelInfo && (
          <p className="font-display mt-4 text-xl text-ink-soft">
            {panelInfo.event}, {panelInfo.year}
          </p>
        )}
        {notice ? (
          <div className="mt-3">{notice}</div>
        ) : seekingText ? (
          <div className="mt-3">{seekingLine(seekingText)}</div>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-ink-faint">
            Khi {character?.name ?? "nhân vật"} kể tới một trận đánh, một di tích hay một áng văn có tư liệu, ảnh hoặc
            video sẽ hiện ở khung này.
          </p>
        )}
      </div>
    );
  }

  return (
    <aside aria-label="Minh họa" data-slot="illustration" className="shrink-0 border-b border-line md:w-80 md:border-b-0 lg:w-96 xl:w-[26rem]">
      {/* Điện thoại: minh họa mới quét ra từ trái sang. */}
      <div className="overflow-hidden md:hidden">
        <AnimatePresence mode={reduce ? "sync" : "wait"} initial={false}>
          <m.div
            key={visualKey}
            initial={reduce ? false : { clipPath: "inset(0 100% 0 0)", opacity: 0.4 }}
            animate={{ clipPath: "inset(0 0% 0 0)", opacity: 1, transition: { duration: 0.45, ease: [0.22, 0.7, 0.2, 1] } }}
            exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.12 } }}
          >
            {mobile}
          </m.div>
        </AnimatePresence>
        {limitNotice && (
          <p role="status" className="status-line bg-paper-deep/50 px-4 py-1.5 text-xs leading-snug text-ink-soft">
            {limitNotice}
          </p>
        )}
      </div>

      {/* Máy tính: minh họa mới mở ra như cuộn tranh từ trên xuống. */}
      <div className="hidden h-full flex-col overflow-hidden rounded-lg border border-line bg-scroll/70 md:flex">
        {limitNotice && (
          <p role="status" className="status-line shrink-0 border-b border-line bg-paper-deep/60 px-4 py-2 text-[13px] leading-snug text-ink-soft">
            {limitNotice}
          </p>
        )}
        <AnimatePresence mode={reduce ? "sync" : "wait"} initial={false}>
          <m.div
            key={visualKey}
            className="flex min-h-0 flex-1 flex-col"
            initial={reduce ? false : { clipPath: "inset(0 0 100% 0)", opacity: 0.3 }}
            animate={{ clipPath: "inset(0 0 0% 0)", opacity: 1, transition: { duration: 0.6, ease: [0.22, 0.7, 0.2, 1] } }}
            exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.15 } }}
          >
            {desktop}
          </m.div>
        </AnimatePresence>
      </div>

      <MediaViewer media={viewing} onClose={() => setViewing(null)} />
    </aside>
  );
});
