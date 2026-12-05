"use client";

import { PulseStar } from "@/components/motion/DrumStar";
import { useEffect, useRef, useState } from "react";
import type { VideoClip } from "@/lib/media/types";
import { formatClock, thumbnailUrl, videoNatureLabel, watchUrl, YOUTUBE_EMBED_HOST } from "@/lib/media/video";
import { loadYouTubeApi, YT_STATE, type YTPlayer } from "@/lib/client/youtubeApi";

// Phần video trong vùng minh họa (Phase 4).
// - Trước khi bấm phát: chỉ có ảnh xem trước (i.ytimg.com) và nút phát; chưa tải script hay khung nào của YouTube.
// - Bấm phát: nạp IFrame Player API, dựng trình phát ở chế độ hạn chế cookie (youtube-nocookie.com), phát từ mốc
//   bắt đầu, tự dừng ở mốc kết thúc (tham số end + theo dõi thời điểm phát). Khung phát ẩn dưới dòng "Đang mở
//   video…" tới khi trình phát báo sẵn sàng, để không bao giờ lộ màn hình lỗi của YouTube.
// - Gỡ component = gỡ khung phát = video dừng ngay (đổi lượt, đổi nhân vật, tắt công tắc).

export type SegmentStatus = "ended" | "error";

/** Trình phát một đoạn. Chỉ được dựng sau khi người dùng bấm phát. */
export function YouTubeSegment({ clip, onStatus }: { clip: VideoClip; onStatus: (s: SegmentStatus) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let disposed = false;
    let finished = false;
    let watch: ReturnType<typeof setInterval> | undefined;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    const host = hostRef.current;

    const finish = (s: SegmentStatus) => {
      if (disposed || finished) return;
      finished = true;
      clearTimeout(failTimer);
      clearTimeout(revealTimer);
      clearInterval(watch);
      try {
        player?.pauseVideo();
      } catch {
        // trình phát đã hỏng: bỏ qua
      }
      onStatusRef.current(s);
    };
    // Không có tín hiệu nào từ trình phát trong 15 giây: coi như lỗi (hiện phương án dự phòng, không lộ khung lỗi).
    const failTimer = setTimeout(() => finish("error"), 15_000);
    const reveal = () => {
      clearTimeout(failTimer);
      if (!disposed) setVisible(true);
    };

    loadYouTubeApi()
      .then((YT) => {
        if (disposed || !host) return;
        const mount = document.createElement("div");
        host.appendChild(mount);
        player = new YT.Player(mount, {
          host: YOUTUBE_EMBED_HOST,
          videoId: clip.videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            start: clip.start,
            end: clip.end,
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            hl: "vi",
            cc_lang_pref: "vi",
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              // Chờ thêm một nhịp: video lỗi (bị gỡ, chặn nhúng) báo onError ngay sau onReady.
              revealTimer = setTimeout(reveal, 1_200);
              watch = setInterval(() => {
                const t = player?.getCurrentTime?.();
                if (typeof t === "number" && t >= clip.end - 0.3) finish("ended");
              }, 250);
            },
            onStateChange: (e) => {
              if (e.data === YT_STATE.PLAYING || e.data === YT_STATE.BUFFERING) reveal();
              if (e.data === YT_STATE.ENDED) finish("ended");
            },
            onError: () => finish("error"),
          },
        });
      })
      .catch(() => finish("error"));

    return () => {
      disposed = true;
      clearTimeout(failTimer);
      clearTimeout(revealTimer);
      clearInterval(watch);
      try {
        player?.destroy();
      } catch {
        // bỏ qua
      }
      if (host) host.replaceChildren();
    };
  }, [clip.videoId, clip.start, clip.end]);

  return (
    <div className="relative h-full w-full bg-ink">
      <div
        ref={hostRef}
        className={`absolute inset-0 transition-opacity [&_iframe]:h-full [&_iframe]:w-full ${visible ? "opacity-100" : "opacity-0"}`}
      />
      {!visible && (
        <p className="absolute inset-0 flex items-center justify-center gap-2.5 text-sm text-scroll" role="status">
          <PulseStar size={18} className="text-quy" />
          Đang mở video
        </p>
      )}
    </div>
  );
}

function PlayIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
    </svg>
  );
}

/** Ảnh xem trước 16:9 (cắt phần viền đen của ảnh 4:3 của YouTube). */
export function VideoThumb({ clip, className = "" }: { clip: VideoClip; className?: string }) {
  return (
    <img
      src={thumbnailUrl(clip.videoId)}
      alt=""
      referrerPolicy="no-referrer"
      decoding="async"
      className={`object-cover ${className}`}
    />
  );
}

/**
 * Nhãn loại + chú thích + kênh, đoạn, link mở video gốc đúng mốc. Bắt buộc đi kèm mọi video.
 * compact: bản gọn dưới khung phát trên điện thoại (nhãn loại đã hiện ở dải phía trên), để lời thoại còn chỗ.
 */
export function VideoCredit({ clip, compact = false, className = "" }: { clip: VideoClip; compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <div className={className}>
        <p className="line-clamp-2 text-xs leading-snug text-ink">{clip.caption}</p>
        <p className="mt-0.5 text-xs leading-snug text-ink-faint">
          Kênh {clip.channel}, đoạn {formatClock(clip.start)} đến {formatClock(clip.end)}.{" "}
          <a href={watchUrl(clip.videoId, clip.start)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            Mở trên YouTube
          </a>
        </p>
      </div>
    );
  }
  return (
    <div className={className}>
      <p className="text-xs font-semibold text-cinnabar">{videoNatureLabel(clip.nature)}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{clip.caption}</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-faint">
        Video của kênh {clip.channel}, trích đoạn {formatClock(clip.start)} đến {formatClock(clip.end)}.{" "}
        <a
          href={watchUrl(clip.videoId, clip.start)}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-cinnabar"
        >
          Mở trên YouTube
        </a>
      </p>
    </div>
  );
}

/**
 * Khung 16:9 của vùng minh họa: ảnh xem trước + nút phát, hoặc trình phát đang chạy, hoặc thẻ hết đoạn.
 * Video không cho nhúng: chỉ có link mở đúng đoạn trên YouTube.
 */
export function VideoStage({
  clip,
  playing,
  ended,
  onPlay,
  onStatus,
}: {
  clip: VideoClip;
  playing: boolean;
  ended: boolean;
  onPlay: () => void;
  onStatus: (s: SegmentStatus) => void;
}) {
  if (playing && clip.embeddable) return <YouTubeSegment clip={clip} onStatus={onStatus} />;
  return (
    <div className="relative h-full w-full overflow-hidden bg-ink/85">
      <VideoThumb clip={clip} className="h-full w-full opacity-90" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/25 p-3 text-center">
        {!clip.embeddable ? (
          <>
            <p className="rounded bg-scroll/95 px-2 py-1 text-xs text-ink-soft">Kênh này không cho phát video trên trang khác</p>
            <a
              href={watchUrl(clip.videoId, clip.start)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-md bg-cinnabar px-3 text-sm font-medium text-scroll hover:bg-cinnabar-deep active:scale-[0.97]"
            >
              Xem đoạn {formatClock(clip.start)}–{formatClock(clip.end)} trên YouTube
            </a>
          </>
        ) : ended ? (
          <>
            <p className="rounded bg-scroll/95 px-2 py-1 text-xs text-ink-soft">Đã hết đoạn trích</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onPlay}
                className="inline-flex min-h-11 items-center rounded-md bg-cinnabar px-3 text-sm font-medium text-scroll hover:bg-cinnabar-deep active:scale-[0.97]"
              >
                Xem lại
              </button>
              <a
                href={watchUrl(clip.videoId, clip.end)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-md bg-scroll/95 px-3 text-sm text-ink hover:text-cinnabar"
              >
                Xem tiếp trên YouTube
              </a>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={onPlay}
            aria-label={`Phát đoạn ${formatClock(clip.start)}–${formatClock(clip.end)}: ${clip.caption}`}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-cinnabar text-scroll shadow-md ring-2 ring-scroll/80 transition-transform hover:scale-105 hover:bg-cinnabar-deep"
          >
            <PlayIcon className="ml-0.5 h-7 w-7" />
          </button>
        )}
        <span className="absolute right-2 bottom-2 rounded bg-ink/80 px-1.5 py-0.5 text-xs text-scroll">
          {formatClock(clip.start)}–{formatClock(clip.end)}
        </span>
      </div>
    </div>
  );
}

/** Dòng báo video không phát được + link gốc (phương án dự phòng). */
export function VideoUnavailable({ clip, className = "" }: { clip: VideoClip; className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-ink-soft italic ${className}`}>
      Video của câu trả lời này không phát được ở đây.{" "}
      <a
        href={watchUrl(clip.videoId, clip.start)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-cinnabar not-italic underline underline-offset-2"
      >
        Mở video gốc ({formatClock(clip.start)})
      </a>
    </p>
  );
}
