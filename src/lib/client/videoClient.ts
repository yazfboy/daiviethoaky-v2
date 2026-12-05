import { noteFailure } from "@/lib/client/apiStatus";
import type { VideoClip } from "@/lib/media/types";
import { sanitizeVideoClip } from "@/lib/media/video";
import type { SignedVideoBrief, VideoResponse } from "@/lib/videoProtocol";

// Gọi POST /api/video (tìm và cắt đoạn video) sau khi AI Đạo diễn trả đề bài. Chạy song song với lời thoại,
// thường mất vài giây tới vài chục giây. Mọi lỗi đều thành "không có video": không báo lỗi vào chat.

export async function requestVideo(opts: {
  characterId: string;
  question: string;
  /** Đề bài kèm chữ ký, gửi nguyên văn như /api/director trả về. */
  brief: SignedVideoBrief;
  /**
   * Thời gian (ms) còn lại tới hạn hiện video của lượt (50 giây kể từ lúc gửi câu hỏi). Server chỉ tìm trong khoảng
   * này; trình duyệt cũng bỏ chờ khi hết khoảng này.
   */
  budgetMs: number;
  signal: AbortSignal;
}): Promise<VideoClip | null> {
  const ac = new AbortController();
  const onOuter = () => ac.abort();
  opts.signal.addEventListener("abort", onOuter, { once: true });
  const timer = setTimeout(() => ac.abort(), Math.max(0, opts.budgetMs));
  try {
    const res = await fetch("/api/video", {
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
      await noteFailure(res, "video");
      return null;
    }
    const data = (await res.json()) as Partial<VideoResponse>;
    return sanitizeVideoClip(data?.clip);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    opts.signal.removeEventListener("abort", onOuter);
  }
}
