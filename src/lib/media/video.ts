import type { VideoClip, VideoNature } from "@/lib/media/types";

// Hàm dùng chung cho video (trình duyệt và server, không có bí mật): nhãn loại, mốc giờ, URL, kiểm dữ liệu.

/** Độ dài cho phép của một đoạn cắt (giây). */
export const MIN_CLIP_SEC = 15;
export const MAX_CLIP_SEC = 90;

/** Trình phát nhúng ở chế độ hạn chế cookie của YouTube (khớp header CSP frame-src trong next.config.ts). */
export const YOUTUBE_EMBED_HOST = "https://www.youtube-nocookie.com";
/** Host ảnh xem trước (khớp CSP img-src). */
export const YOUTUBE_THUMB_HOST = "https://i.ytimg.com";

export const VIDEO_NATURES: readonly VideoNature[] = ["tu-lieu", "phim-tai-lieu", "dung-lai", "hoat-hinh"];

const NATURE_LABEL: Record<VideoNature, string> = {
  "tu-lieu": "Tư liệu quay ngày nay",
  "phim-tai-lieu": "Phim tài liệu",
  "dung-lai": "Cảnh dựng lại, phim truyện: không phải tư liệu gốc",
  "hoat-hinh": "Phim hoạt hình: không phải tư liệu gốc",
};

/** Nhãn loại video bắt buộc hiện trước chú thích. */
export function videoNatureLabel(nature: VideoNature): string {
  return NATURE_LABEL[nature];
}

/** Giây → "mm:ss" (hoặc "h:mm:ss" khi quá một giờ). */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "mm:ss", "h:mm:ss" hoặc số giây → giây; sai định dạng thì null. */
export function parseClock(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : null;
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const m = t.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const [, h, mm, ss] = m;
  if (Number(ss) >= 60 || (h !== undefined && Number(mm) >= 60)) return null;
  return Number(h ?? 0) * 3600 + Number(mm) * 60 + Number(ss);
}

/** Link mở video gốc trên YouTube đúng mốc bắt đầu. */
export function watchUrl(videoId: string, start = 0): string {
  return `https://www.youtube.com/watch?v=${videoId}${start > 0 ? `&t=${Math.floor(start)}s` : ""}`;
}

/** Ảnh xem trước 480×360 (luôn có với video công khai; phần 16:9 nằm giữa, cắt bằng object-fit). */
export function thumbnailUrl(videoId: string): string {
  return `${YOUTUBE_THUMB_HOST}/vi/${videoId}/hqdefault.jpg`;
}

export function isVideoId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{11}$/.test(v);
}

function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

/**
 * Kiểm một đoạn video nhận từ server hoặc đọc lại từ lịch sử; dữ liệu lạ thì trả null (giao diện bỏ qua,
 * không làm hỏng cả lịch sử).
 */
export function sanitizeVideoClip(raw: unknown): VideoClip | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.kind !== "video" || !isVideoId(r.videoId)) return null;
  const start = typeof r.start === "number" && Number.isFinite(r.start) ? Math.floor(r.start) : NaN;
  const end = typeof r.end === "number" && Number.isFinite(r.end) ? Math.floor(r.end) : NaN;
  if (!(start >= 0) || !(end > start) || end - start > MAX_CLIP_SEC + 30) return null;
  if (!VIDEO_NATURES.includes(r.nature as VideoNature)) return null;
  const caption = cleanText(r.caption, 400);
  const channel = cleanText(r.channel, 120);
  if (!caption || !channel) return null;
  return {
    kind: "video",
    videoId: r.videoId,
    start,
    end,
    nature: r.nature as VideoNature,
    caption,
    channel,
    title: cleanText(r.title, 200) ?? "",
    embeddable: r.embeddable !== false,
  };
}
