import type { ChatTurn } from "@/lib/chatProtocol";
import { noteFailure } from "@/lib/client/apiStatus";
import type { DirectorResponse, Shot } from "@/lib/directorProtocol";
import { getImage } from "@/lib/media/catalog";
import { sanitizePaintingBrief, type SignedPaintingBrief } from "@/lib/paintingProtocol";
import { parseSaBanCode } from "@/lib/saBan/catalog";

// Gọi AI Đạo diễn (POST /api/director) song song với lời thoại.
// Mọi lỗi (mạng, server, quá giờ, dữ liệu lạ) đều thành "không ảnh": minh họa không bao giờ báo lỗi vào chat.

const NONE: Shot = { kind: "none" };
/** Đạo diễn phía server tự giới hạn 9 giây; trình duyệt chờ tối đa 11 giây rồi bỏ. */
const DIRECTOR_TIMEOUT_MS = 11_000;

export interface DirectorResult {
  shot: Shot;
  /** Đề bài vẽ tranh AI kèm chữ ký của server (chỉ khi kho không có ảnh và phần vẽ đang bật). */
  painting: SignedPaintingBrief | null;
}

export async function requestShot(opts: {
  characterId: string;
  messages: ChatTurn[];
  shown: string[];
  /** Sa bàn đang mở ở khung minh họa, mã "<trận>/<giai đoạn>" (Phase 8). */
  open?: string | null;
  signal: AbortSignal;
}): Promise<DirectorResult> {
  const ac = new AbortController();
  const onOuter = () => ac.abort();
  opts.signal.addEventListener("abort", onOuter, { once: true });
  const timer = setTimeout(() => ac.abort(), DIRECTOR_TIMEOUT_MS);
  try {
    const res = await fetch("/api/director", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: opts.characterId,
        messages: opts.messages,
        shown: opts.shown,
        ...(opts.open ? { open: opts.open } : {}),
      }),
      signal: ac.signal,
    });
    if (!res.ok) {
      await noteFailure(res, "director");
      return { shot: NONE, painting: null };
    }
    const data = (await res.json()) as Partial<DirectorResponse>;
    const shot = data?.shot;
    const pBrief = sanitizePaintingBrief(data?.painting);
    const pSig = data?.painting?.sig;
    const painting = pBrief && typeof pSig === "string" ? { ...pBrief, sig: pSig } : null;
    if (shot?.kind === "image" && typeof shot.mediaId === "string" && getImage(shot.mediaId)) {
      return { shot, painting: null };
    }
    // Sa bàn (Phase 8): chỉ nhận mã có trong danh mục; ảnh dự phòng phải có trong kho, không thì bỏ.
    if (shot?.kind === "sa-ban") {
      const ref = parseSaBanCode(`${shot.battle}/${shot.stage}`);
      if (ref) {
        const fb = typeof shot.fallbackMediaId === "string" && getImage(shot.fallbackMediaId) ? shot.fallbackMediaId : null;
        return { shot: { kind: "sa-ban", ...ref, ...(fb ? { fallbackMediaId: fb } : {}) }, painting: null };
      }
    }
    return { shot: NONE, painting };
  } catch {
    return { shot: NONE, painting: null };
  } finally {
    clearTimeout(timer);
    opts.signal.removeEventListener("abort", onOuter);
  }
}

/** Tải trước ảnh (đúng srcset/sizes mà giao diện dùng, để trình duyệt dùng lại bản đã tải). */
export function preloadImage(src: string, srcSet: string, sizes: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.sizes = sizes;
    img.srcset = srcSet;
    const finish = (ok: boolean) => {
      img.onload = img.onerror = null;
      signal.removeEventListener("abort", onAbort);
      resolve(ok);
    };
    const onAbort = () => {
      img.src = "";
      finish(false);
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    signal.addEventListener("abort", onAbort, { once: true });
    img.src = src;
  });
}
