import type { VideoClip } from "@/lib/media/types";
import { sanitizeVideoClip } from "@/lib/media/video";
import type { SignedVideoBrief, VideoResponse } from "@/lib/videoProtocol";

// Gọi POST /api/video (tìm và cắt đoạn video) sau khi AI Đạo diễn trả đề bài. Chạy song song với lời thoại,
// có thể mất 15–30 giây. Mọi lỗi đều thành "không có video": không báo lỗi vào chat.

/** Server tự giới hạn 45 giây cho cả lượt; trình duyệt chờ tối đa 60 giây rồi bỏ. */
const VIDEO_TIMEOUT_MS = 60_000;

export async function requestVideo(opts: {
  characterId: string;
  question: string;
  /** Đề bài kèm chữ ký, gửi nguyên văn như /api/director trả về. */
  brief: SignedVideoBrief;
  signal: AbortSignal;
}): Promise<VideoClip | null> {
  const ac = new AbortController();
  const onOuter = () => ac.abort();
  opts.signal.addEventListener("abort", onOuter, { once: true });
  const timer = setTimeout(() => ac.abort(), VIDEO_TIMEOUT_MS);
  try {
    const res = await fetch("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: opts.characterId, question: opts.question, brief: opts.brief, sig: opts.brief.sig }),
      signal: ac.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<VideoResponse>;
    return sanitizeVideoClip(data?.clip);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    opts.signal.removeEventListener("abort", onOuter);
  }
}
