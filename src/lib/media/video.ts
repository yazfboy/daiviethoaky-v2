import type { VideoClip, VideoNature } from "@/lib/media/types";

// Đoạn video cũ trong lịch sử trò chuyện. Minh họa bằng video đã gỡ ở Phase 8 (code cất ở nhánh video-luu); lượt cũ
// có video chỉ còn thẻ link mở đúng mốc trên YouTube, không nhúng trình phát, không tải ảnh xem trước.

/** Độ dài tối đa của một đoạn cắt ở Phase 4 (giây), để nhận ra dữ liệu lạ khi đọc lại lịch sử. */
const MAX_CLIP_SEC = 90;

const VIDEO_NATURES: readonly VideoNature[] = ["tu-lieu", "phim-tai-lieu", "dung-lai", "hoat-hinh"];

const NATURE_LABEL: Record<VideoNature, string> = {
  "tu-lieu": "Tư liệu quay ngày nay",
  "phim-tai-lieu": "Phim tài liệu",
  "dung-lai": "Cảnh dựng lại, phim truyện: không phải tư liệu gốc",
  "hoat-hinh": "Phim hoạt hình: không phải tư liệu gốc",
};

/** Nhãn loại video, hiện trước chú thích như ở Phase 4. */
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

/** Link mở video gốc trên YouTube đúng mốc bắt đầu. */
export function watchUrl(videoId: string, start = 0): string {
  return `https://www.youtube.com/watch?v=${videoId}${start > 0 ? `&t=${Math.floor(start)}s` : ""}`;
}

function isVideoId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{11}$/.test(v);
}

function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

/** Kiểm một đoạn video đọc lại từ lịch sử; dữ liệu lạ thì trả null (bỏ qua, không làm hỏng cả lịch sử). */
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
