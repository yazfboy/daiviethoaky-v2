import { PAINTING_LABEL } from "@/lib/media/painting";
import type { ImageMedia, PaintingRef } from "@/lib/media/types";
import { LICENSE_INFO, natureLabel } from "@/lib/media/urls";

/** Nhãn loại ảnh + chú thích + dòng nguồn (tác giả, giấy phép, link trang gốc). Bắt buộc đi kèm mọi ảnh. */
export function MediaCredit({ image, className = "" }: { image: ImageMedia; className?: string }) {
  const license = LICENSE_INFO[image.license];
  return (
    <div className={className}>
      <p className="text-[13px] font-semibold text-cinnabar">{natureLabel(image)}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{image.caption}</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-faint">
        Ảnh của {image.author}, {image.license === "PD" ? "thuộc " : "giấy phép "}
        {image.license === "PD" ? (
          "phạm vi công cộng"
        ) : license.url ? (
          <a href={license.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-cinnabar">
            {license.label}
          </a>
        ) : (
          license.label
        )}
        , lưu tại{" "}
        <a
          href={image.sourcePage}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-cinnabar"
        >
          Wikimedia Commons
        </a>
        .
      </p>
    </div>
  );
}

/** Nhãn bắt buộc + chú thích tiếng Việt đủ dấu cho tranh AI vẽ dự phòng (Phase 5). */
export function PaintingCredit({ painting, className = "" }: { painting: PaintingRef; className?: string }) {
  return (
    <div className={className}>
      <p className="text-[13px] font-semibold text-cinnabar">{PAINTING_LABEL}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{painting.caption}</p>
    </div>
  );
}
