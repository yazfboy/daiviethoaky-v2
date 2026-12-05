import "server-only";

import { CONSENT_COOKIE, SESSION_COOKIE, type RateFlow, type RateLimitedBody } from "@/lib/guardProtocol";
import { limiter, rateLimitEnabled, rulesFor } from "@/lib/server/rateLimit";

// Chốt chặn chung cho các API tốn tài nguyên (chat, đạo diễn, video, tranh), Phase 7:
// 1. Chưa xác nhận 18+ (thiếu cookie dvhk_18) → 403 CONSENT_REQUIRED, kể cả khi gọi thẳng API.
// 2. Vượt giới hạn tần suất theo phiên hoặc theo IP → 429 RATE_LIMITED kèm Retry-After.

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function hasConsent(req: Request): boolean {
  return readCookie(req, CONSENT_COOKIE) === "1";
}

const SID = /^[A-Za-z0-9_-]{16,64}$/;

export function sessionId(req: Request): string | undefined {
  const sid = readCookie(req, SESSION_COOKIE);
  return sid && SID.test(sid) ? sid : undefined;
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

export function consentRequired(): Response {
  return Response.json({ error: { code: "CONSENT_REQUIRED" } }, { status: 403, headers: { "Cache-Control": "no-store" } });
}

/** Ghi nhận một lần gọi luồng `flow`; vượt mức thì trả phản hồi 429, còn lại trả null. */
export function rateLimit(req: Request, flow: RateFlow): Response | null {
  if (!rateLimitEnabled()) return null;
  const rules = rulesFor(flow);
  const ip = clientIp(req);
  const sid = sessionId(req);
  // Không có mã phiên (vd gọi thẳng API không kèm cookie): mức theo phiên áp cho cả IP đó.
  const sessionKey = sid ? `${flow}:s:${sid}` : `${flow}:s-ip:${ip}`;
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
