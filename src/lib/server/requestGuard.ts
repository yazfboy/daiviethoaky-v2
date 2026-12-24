import "server-only";

import type { RateFlow, RateLimitedBody } from "@/lib/guardProtocol";
import { aiUser, authRequired, clearSessionCookies, isSecure } from "@/lib/server/auth";
import { limiter, rateLimitEnabled, rulesFor } from "@/lib/server/rateLimit";
import { cookieFrom } from "@/lib/server/sessionToken";

// Chốt chặn chung cho các API tốn tài nguyên (chat, đạo diễn, tranh, giọng đọc):
// 1. Phase 12: không có phiên đăng nhập hợp lệ → 401 AUTH_REQUIRED, kể cả khi gọi thẳng API (thay cho 403 18+ Phase 7;
//    xác nhận 18+ nay gắn với tài khoản, có phiên tức là đã xác nhận).
// 2. Vượt giới hạn tần suất theo tài khoản hoặc theo IP → 429 RATE_LIMITED kèm Retry-After.

export function readCookie(req: Request, name: string): string | undefined {
  return cookieFrom(req.headers.get("cookie"), name);
}

/**
 * Kiểm phiên cho API AI: trả mã tài khoản, hoặc phản hồi 401 để route trả về ngay.
 * Chỉ kiểm chữ ký cookie, không đợi CSDL (không làm chậm chữ đầu).
 */
export function requireAiUser(req: Request): { uid: string } | Response {
  const c = aiUser(req);
  // Xóa luôn cookie hỏng hay đã thu hồi, để trang đăng nhập không tưởng máy này vẫn đang đăng nhập.
  return c ? { uid: c.uid } : authRequired(clearSessionCookies(isSecure(req)));
}

/**
 * IP người dùng. Trên Render, Cloudflare đứng trước và ghi đè CF-Connecting-IP (người dùng không tự đặt được);
 * X-Forwarded-For chỉ dùng dự phòng (phần tử đầu có thể bị giả).
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  const ip =
    h.get("cf-connecting-ip") ??
    h.get("true-client-ip") ??
    h.get("x-forwarded-for")?.split(",")[0] ??
    h.get("x-real-ip") ??
    "";
  return ip.trim().slice(0, 64) || "local";
}

/**
 * Ghi nhận một lần gọi luồng `flow`; vượt mức thì trả phản hồi 429, còn lại trả null.
 * `uid`: mã tài khoản (Phase 12); chưa đăng nhập thì mức "theo phiên" áp cho cả IP đó.
 */
export function rateLimit(req: Request, flow: RateFlow, uid?: string): Response | null {
  if (!rateLimitEnabled()) return null;
  const rules = rulesFor(flow);
  const ip = clientIp(req);
  const sessionKey = uid ? `${flow}:u:${uid}` : `${flow}:s-ip:${ip}`;
  const r = limiter.take([
    { key: sessionKey, rules: rules.session },
    { key: `${flow}:ip:${ip}`, rules: rules.ip },
  ]);
  if (r.ok) return null;
  const body: RateLimitedBody = { error: { code: "RATE_LIMITED", flow, retryAfterSec: r.retryAfterSec } };
  return Response.json(body, {
    status: 429,
    headers: { "Retry-After": String(r.retryAfterSec), "Cache-Control": "no-store" },
  });
}

/** Ghi lời người dùng vào log hay không: mặc định có khi chạy ở máy, không khi chạy trên Render (bản public). */
export function logUserText(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.LOG_USER_TEXT?.trim();
  if (v) return !/^(false|0|off|no)$/i.test(v);
  return !env.RENDER;
}

/** Trích ngắn lời người dùng để ghi log, hoặc "(ẩn)" ở bản public. */
export function logExcerpt(text: string, max = 40): string {
  if (!logUserText()) return "(ẩn)";
  const q = text.replace(/\s+/g, " ").trim();
  return q.length > max ? `${q.slice(0, max)}…` : q;
}

/** Email trong log: chỉ hiện khi LOG_USER_TEXT bật, còn không thì "(ẩn)". */
export function logEmail(email: string): string {
  return logUserText() ? email : "(ẩn)";
}
