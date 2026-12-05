import type { RateFlow, RateLimitedBody } from "@/lib/guardProtocol";

// Phase 7: các lời gọi minh họa (đạo diễn, video, tranh) vẫn lặng lẽ trả "không có minh họa" khi lỗi, nhưng báo cho
// màn chat biết hai trường hợp người dùng cần thấy: vượt giới hạn tần suất (kèm thời gian chờ) và chưa xác nhận 18+.

export type ApiNotice = { type: "rate-limited"; flow: RateFlow; retryAfterSec: number } | { type: "consent-required" };

type Listener = (n: ApiNotice) => void;
const listeners = new Set<Listener>();

export function onApiNotice(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(n: ApiNotice): void {
  for (const fn of listeners) fn(n);
}

/** Số giây chờ từ phản hồi 429 (thân JSON hoặc header Retry-After), tối thiểu 1. */
export async function retryAfterOf(res: Response): Promise<number> {
  let sec = Number(res.headers.get("Retry-After"));
  try {
    const data = (await res.clone().json()) as Partial<RateLimitedBody>;
    if (typeof data?.error?.retryAfterSec === "number") sec = data.error.retryAfterSec;
  } catch {
    // không phải JSON
  }
  return Number.isFinite(sec) && sec > 0 ? Math.ceil(sec) : 60;
}

/** Gọi khi một lời gọi minh họa trả mã lỗi: phát thông báo nếu là 429 hoặc 403 chưa xác nhận. */
export async function noteFailure(res: Response, flow: RateFlow): Promise<void> {
  if (res.status === 429) {
    emit({ type: "rate-limited", flow, retryAfterSec: await retryAfterOf(res) });
    return;
  }
  if (res.status === 403) {
    try {
      const data = (await res.clone().json()) as { error?: { code?: string } };
      if (data?.error?.code === "CONSENT_REQUIRED") emit({ type: "consent-required" });
    } catch {
      // bỏ qua
    }
  }
}

/** Hỏi /api/health; true khi chính app trả lời (không phải trang chờ của Render). */
export async function checkHealth(timeoutMs = 8_000): Promise<boolean> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: ac.signal });
    if (!res.ok) return false;
    const data = (await res.json()) as { app?: string };
    return data?.app === "dai-viet-hoa-ky";
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

let lastWake = 0;
/**
 * Đánh thức máy chủ sớm (vd khi người dùng bắt đầu gõ sau một lúc lâu bỏ trang): gọi /api/health không chờ kết quả.
 * Render gói miễn phí ngủ sau 15 phút không có truy cập; gọi sớm giúp câu hỏi sắp gửi không phải chờ máy chủ dậy.
 */
export function wakeServer(minGapMs = 5 * 60_000): void {
  const now = Date.now();
  if (now - lastWake < minGapMs) return;
  lastWake = now;
  void checkHealth(90_000);
}
