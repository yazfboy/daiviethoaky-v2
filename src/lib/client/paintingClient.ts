import { noteFailure } from "@/lib/client/apiStatus";
import { sanitizePaintingRef } from "@/lib/media/painting";
import type { PaintingRef } from "@/lib/media/types";
import type { PaintingResponse, SignedPaintingBrief } from "@/lib/paintingProtocol";

// Gọi POST /api/painting (vẽ tranh cổ phong dự phòng) sau khi AI Đạo diễn trả đề bài.
// Chạy song song với lời thoại; mọi lỗi đều thành null (không báo lỗi vào chat).

export async function requestPainting(opts: {
  characterId: string;
  question: string;
  /** Đề bài vẽ kèm chữ ký của server, gửi nguyên văn như /api/director trả về. */
  brief: SignedPaintingBrief;
  /** Thời gian (ms) còn lại tới hạn hiện tranh của lượt (30 giây kể từ lúc gửi câu hỏi). */
  budgetMs: number;
  signal: AbortSignal;
}): Promise<PaintingRef | null> {
  const ac = new AbortController();
  const onOuter = () => ac.abort();
  opts.signal.addEventListener("abort", onOuter, { once: true });
  const timer = setTimeout(() => ac.abort(), Math.max(0, opts.budgetMs));
  try {
    const res = await fetch("/api/painting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: opts.characterId,
        question: opts.question,
        brief: opts.brief,
        sig: opts.brief.sig,
        budgetMs: Math.round(opts.budgetMs),
      }),
      signal: ac.signal,
    });
    if (!res.ok) {
      await noteFailure(res, "painting");
      return null;
    }
    const data = (await res.json()) as Partial<PaintingResponse>;
    return sanitizePaintingRef(data?.painting);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    opts.signal.removeEventListener("abort", onOuter);
  }
}
