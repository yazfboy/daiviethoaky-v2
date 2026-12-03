import type { PaintingRef } from "@/lib/media/types";
import { lacksDiacritics } from "@/lib/media/videoText";

// Tiện ích dùng chung trình duyệt và server cho tranh AI vẽ dự phòng (Phase 5).

/** Nhãn bắt buộc trên mọi tranh AI (cả khung nhỏ lẫn bản lớn). */
export const PAINTING_LABEL = "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử";

/** Định dạng mã file tranh hợp lệ (chống path traversal, chỉ nhận chữ thường a-f và số). */
export const PAINTING_ID_RE = /^[a-f0-9]{16,32}$/;

export function isValidPaintingId(id: unknown): id is string {
  return typeof id === "string" && PAINTING_ID_RE.test(id);
}

/** Đường dẫn tải tranh từ chính server của app (trình duyệt không bao giờ gọi thẳng dịch vụ vẽ). */
export function paintingUrl(id: string): string {
  return `/api/paintings/${encodeURIComponent(id)}`;
}

/** Kiểm và làm sạch tham chiếu tranh (khi đọc từ localStorage hoặc nhận từ /api/painting). */
export function sanitizePaintingRef(raw: unknown): PaintingRef | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.kind !== "painting") return null;
  if (!isValidPaintingId(r.id)) return null;
  const caption = typeof r.caption === "string" ? r.caption.replace(/\s+/g, " ").trim().slice(0, 220) : "";
  if (caption.length < 4 || lacksDiacritics(caption)) return null;
  return { kind: "painting", id: r.id, caption };
}
