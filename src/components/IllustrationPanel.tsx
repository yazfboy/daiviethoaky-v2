"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { lazy, memo, Suspense, useState, type ReactNode } from "react";
import { PulseStar } from "@/components/motion/DrumStar";
import { Emblem } from "@/components/home/Emblem";
import type { CharacterId } from "@/lib/characters";
import { HOME_PANELS } from "@/lib/ui/homeCopy";
import { MediaCredit, PaintingCredit } from "@/components/MediaCredit";
import { MediaViewer, type ViewableMedia } from "@/components/MediaViewer";
import { PAINTING_LABEL, paintingUrl } from "@/lib/media/painting";
import type { ImageMedia, PaintingRef, VideoClip } from "@/lib/media/types";
import { formatClock, videoNatureLabel, watchUrl } from "@/lib/media/video";
import { imageSrcSet, imageUrl, natureLabel, PANEL_SIZES, PANEL_WIDTHS } from "@/lib/media/urls";

// Sa bàn (Phase 8): chunk riêng, chỉ tải khi có sa bàn để hiện.
const SaBanDesktop = lazy(() => import("@/components/saBan/SaBanPanel").then((mod) => ({ default: mod.SaBanDesktop })));
const SaBanMobile = lazy(() => import("@/components/saBan/SaBanPanel").then((mod) => ({ default: mod.SaBanMobile })));

/** Sa bàn đang hiện: lượt đáp, trận, giai đoạn đang xem. */
export interface PanelSaBan {
  turn: string;
  battle: string;
  stage: string;
}

/**
 * Vùng minh họa: sa bàn trận đánh (Phase 8), ảnh tư liệu (Phase 3) hoặc tranh cổ phong do AI vẽ dự phòng (Phase 5).
 * Thứ tự ưu tiên hiển thị trong một lượt: sa bàn → ảnh tư liệu → tranh AI → trống. Lượt cũ có video (Phase 4, gỡ ở
 * Phase 8) hiện thêm thẻ link mở YouTube đúng mốc: không nhúng trình phát, không tải ảnh xem trước.
 * - Máy tính (>= md): cột bên phải, cao theo khung chat.
 * - Điện thoại: dải gọn phía trên lời thoại (không che lời thoại hay ô nhập), chạm để xem bản lớn.
 * Ảnh/tranh hỏng link thì ẩn hẳn (báo lên qua onBroken / onPaintingBroken), không để khung vỡ.
 */
// memo: màn chat render lại mỗi lần gõ phím; khung minh họa chỉ vẽ lại khi tư liệu hay trạng thái tìm đổi.
export const IllustrationPanel = memo(function IllustrationPanel({
  saBan = null,
  onSaBanStage,
  image,
  painting = null,
  legacyVideo = null,
  seeking,
  seekingPainting = false,
  earlier,
  onBroken,
  onPaintingBroken,
  character,
  limitNotice = null,
}: {
  /** Sa bàn đang hiện (Phase 8); có sa bàn thì không hiện ảnh hay tranh. */
  saBan?: PanelSaBan | null;
  /** Đổi giai đoạn sa bàn (nút tới/lui ở khung minh họa và ở chế độ xem lớn). */
  onSaBanStage?: (turn: string, stage: string) => void;
  /** Ảnh tư liệu đang hiện (null: chưa có). */
  image: ImageMedia | null;
  /** Tranh AI vẽ dự phòng đang hiện (chỉ dùng khi không có ảnh tư liệu). */
  painting?: PaintingRef | null;
  /** Đoạn video cũ của lượt đang hiện (lịch sử từ Phase 4): chỉ hiện thẻ link. */
  legacyVideo?: VideoClip | null;
  /** Đạo diễn đang tìm tư liệu cho lượt mới. */
  seeking: boolean;
  /** Đang vẽ tranh AI dự phòng cho lượt mới. */
  seekingPainting?: boolean;
  /** Minh họa đang hiện thuộc một lượt hỏi trước, không phải lượt mới nhất. */
  earlier: boolean;
  onBroken: (id: string) => void;
  onPaintingBroken?: (id: string) => void;
  /** Nhân vật đang trò chuyện: dùng cho trạng thái đầu của khung minh họa. */
  character?: { id: CharacterId; name: string };
  /** Lời báo minh họa tạm nghỉ vì vượt giới hạn tần suất, kèm thời gian chờ (Phase 7). */
  limitNotice?: string | null;
}) {
  // "sa-ban": đang xem lớn sa bàn của khung minh họa (giai đoạn đi theo khung, đổi ở đâu cũng khớp).
  const [viewing, setViewing] = useState<ViewableMedia | "sa-ban" | null>(null);
  // Điện thoại: người dùng thu gọn sa bàn về dải 56 px; giữ lựa chọn cho các sa bàn sau trong phiên.
  const [mapCollapsed, setMapCollapsed] = useState(false);
  const stageChange = onSaBanStage ?? noop;
  // Giảm chuyển động: minh họa đổi tức thì, không mở cuộn.
  const reduce = useReducedMotion();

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
  const visualKey = saBan
    ? `s|${saBan.turn}|${saBan.battle}`
    : image
    ? `i|${image.id}`
    : painting
      ? `p|${painting.id}`
      : legacyVideo
        ? `v|${legacyVideo.videoId}|${legacyVideo.start}`
        : "empty";
  const seekingText = seeking ? "Đang tìm tư liệu" : seekingPainting ? "Đang vẽ tranh minh họa" : "";

  const panelInfo = character ? HOME_PANELS[character.id] : null;

  // ───────────── Điện thoại ─────────────
  const mobile: ReactNode = saBan ? (
    <Suspense fallback={<div className="min-h-14 bg-paper-deep/50" />}>
      <SaBanMobile
        turn={saBan.turn}
        battle={saBan.battle}
        stage={saBan.stage}
        onStage={stageChange}
        onOpenLarge={() => setViewing("sa-ban")}
        seekingText={seekingText}
        collapsed={mapCollapsed}
        onCollapsed={setMapCollapsed}
      />
    </Suspense>
  ) : (
    <>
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
                {seekingText ? `${seekingText}…` : natureLabel(image)}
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
        ) : legacyVideo ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block text-xs leading-tight font-semibold text-cinnabar">
                {seekingText ? `${seekingText}…` : videoNatureLabel(legacyVideo.nature)}
              </span>
              <span className="block truncate text-xs text-ink-soft">{legacyVideo.title || legacyVideo.caption}</span>
            </span>
            <YouTubeLink clip={legacyVideo} short />
          </>
        ) : seekingText ? (
          seekingLine(seekingText)
        ) : (
          <p className="text-[13px] text-ink-faint">Có tư liệu hợp câu chuyện thì sẽ hiện ở dải này.</p>
        )}
      </div>
      {legacyVideo && (image || painting) && (
        <div className="flex items-center gap-2 border-t border-line/70 bg-paper-deep/50 px-4">
          <span className="min-w-0 flex-1 truncate text-xs text-ink-soft">Đoạn video cũ: {legacyVideo.title || legacyVideo.caption}</span>
          <YouTubeLink clip={legacyVideo} short />
        </div>
      )}
    </>
  );

  // ───────────── Máy tính ─────────────
  let desktop: ReactNode;
  if (saBan) {
    desktop = (
      <Suspense fallback={<div className="flex-1 bg-[#efe4cc]" />}>
        <SaBanDesktop
          turn={saBan.turn}
          battle={saBan.battle}
          stage={saBan.stage}
          onStage={stageChange}
          onOpenLarge={() => setViewing("sa-ban")}
          seekingText={seekingText}
          earlier={earlier}
        />
      </Suspense>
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
          {earlier && !seekingText && <p className="mb-1 text-xs text-ink-faint italic">Ảnh này đi kèm một câu hỏi trước</p>}
          <MediaCredit image={image} />
          {legacyVideo && <LegacyVideoNote clip={legacyVideo} />}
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
          {earlier && !seekingText && <p className="mb-1 text-xs text-ink-faint italic">Tranh này đi kèm một câu hỏi trước</p>}
          <PaintingCredit painting={painting} />
          {legacyVideo && <LegacyVideoNote clip={legacyVideo} />}
        </div>
      </>
    );
  } else if (legacyVideo) {
    desktop = (
      <div className="flex flex-1 flex-col justify-center px-6 py-6">
        {seekingText && <div className="mb-3">{seekingLine(seekingText)}</div>}
        {earlier && !seekingText && <p className="mb-2 text-xs text-ink-faint italic">Video này đi kèm một câu hỏi trước</p>}
        <p className="text-xs font-semibold text-cinnabar">{videoNatureLabel(legacyVideo.nature)}</p>
        <p className="font-display mt-2 text-lg leading-snug text-ink">{legacyVideo.title || legacyVideo.caption}</p>
        {legacyVideo.title && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{legacyVideo.caption}</p>}
        <p className="mt-3 text-[13px] leading-relaxed text-ink-faint">
          Kênh {legacyVideo.channel}, đoạn {formatClock(legacyVideo.start)} đến {formatClock(legacyVideo.end)}. Trang không
          còn phát video, đoạn này xem được trên YouTube.
        </p>
        <div className="mt-2">
          <YouTubeLink clip={legacyVideo} />
        </div>
      </div>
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
        {seekingText ? (
          <div className="mt-3">{seekingLine(seekingText)}</div>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-ink-faint">
            Khi {character?.name ?? "nhân vật"} kể tới một trận đánh, một di tích hay một áng văn có tư liệu, sa bàn hoặc
            ảnh sẽ hiện ở khung này.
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

      <MediaViewer
        media={viewing === "sa-ban" ? (saBan ? { kind: "sa-ban", ...saBan } : null) : viewing}
        onClose={() => setViewing(null)}
        onSaBanStage={stageChange}
      />
    </aside>
  );
});

function noop() {}

/** Link mở đoạn video cũ trên YouTube đúng mốc, trong thẻ mới. Vùng bấm cao 44px. */
function YouTubeLink({ clip, short = false }: { clip: VideoClip; short?: boolean }) {
  return (
    <a
      href={watchUrl(clip.videoId, clip.start)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 shrink-0 items-center text-[13px] font-medium text-cinnabar underline underline-offset-2 hover:decoration-2"
    >
      {short ? "Mở YouTube" : `Mở trên YouTube từ ${formatClock(clip.start)}`}
      <span className="sr-only">{short ? ` từ ${formatClock(clip.start)}` : ""} (mở thẻ mới)</span>
    </a>
  );
}

/** Dòng nhắc lượt này còn đoạn video cũ, đặt dưới phần ghi nguồn của ảnh hoặc tranh. */
function LegacyVideoNote({ clip }: { clip: VideoClip }) {
  return (
    <p className="mt-2 border-t border-line/70 pt-2 text-[13px] leading-relaxed text-ink-faint">
      Lượt này còn đoạn video cũ: {clip.title || clip.caption}, kênh {clip.channel}. <YouTubeLink clip={clip} />
    </p>
  );
}
