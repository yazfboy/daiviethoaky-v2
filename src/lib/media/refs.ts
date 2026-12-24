import { sanitizePaintingRef } from "@/lib/media/painting";
import type { MediaRef } from "@/lib/media/types";
import { sanitizeVideoClip } from "@/lib/media/video";
import { sanitizeSaBanRef } from "@/lib/saBan/catalog";

/**
 * Giữ lại các tham chiếu minh họa hợp lệ của một lượt đáp; dữ liệu lạ thì bỏ (không làm hỏng cả lịch sử).
 * Dùng chung cho trình duyệt (localStorage) và máy chủ (API lịch sử, Phase 12).
 */
export function sanitizeMedia(raw: unknown): MediaRef[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const refs: MediaRef[] = [];
  for (const r of raw.slice(0, 8)) {
    if (!r || typeof r !== "object") continue;
    const kind = (r as { kind?: unknown }).kind;
    if (kind === "image" && typeof (r as { id?: unknown }).id === "string") {
      refs.push({ kind: "image", id: (r as { id: string }).id.slice(0, 200) });
    } else if (kind === "video") {
      const clip = sanitizeVideoClip(r);
      if (clip) refs.push(clip);
    } else if (kind === "painting") {
      const painting = sanitizePaintingRef(r);
      if (painting) refs.push(painting);
    } else if (kind === "sa-ban") {
      const saBan = sanitizeSaBanRef(r);
      if (saBan) refs.push(saBan);
    }
  }
  return refs.length > 0 ? refs : undefined;
}
