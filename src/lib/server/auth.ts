import "server-only";

import { LOGIN_HINT_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE_SEC } from "@/lib/authProtocol";
import { authSecret, cookieFrom, decodeSession, encodeSession, newSessionId, type SessionClaims } from "@/lib/server/sessionToken";

// Phiên đăng nhập phía máy chủ (Phase 12). Tài khoản và lịch sử nằm ở trình duyệt, máy chủ chỉ cấp một cookie đã ký.
// Đăng xuất xóa cookie ở trình duyệt và ghi mã phiên vào danh sách đã hủy trong bộ nhớ, để bản sao cookie cũ không dùng
// tiếp được. Danh sách này mất khi máy chủ khởi động lại; lúc đó bản sao cookie (nếu có ai giữ) còn hiệu lực tới khi hết hạn.

export const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Có dùng cookie Secure không: chạy https (Render) thì có, http://localhost thì không. */
export function isSecure(req: Request): boolean {
  if (process.env.RENDER) return true;
  return new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
}

function cookieAttrs(secure: boolean, maxAge: number, httpOnly: boolean): string {
  return `Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnly ? "; HttpOnly" : ""}${secure ? "; Secure" : ""}`;
}

export function clearSessionCookies(secure: boolean): string[] {
  return [`${SESSION_COOKIE}=; ${cookieAttrs(secure, 0, true)}`, `${LOGIN_HINT_COOKIE}=; ${cookieAttrs(secure, 0, false)}`];
}

/** Bắt đầu phiên cho một tài khoản trên máy người dùng: trả các header Set-Cookie. */
export function startSession(key: string, req: Request): string[] {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC;
  const secure = isSecure(req);
  return [
    `${SESSION_COOKIE}=${encodeSession({ sid: newSessionId(), key, exp }, authSecret())}; ${cookieAttrs(secure, SESSION_MAX_AGE_SEC, true)}`,
    `${LOGIN_HINT_COOKIE}=${key}; ${cookieAttrs(secure, SESSION_MAX_AGE_SEC, false)}`,
  ];
}

const MAX_REVOKED = 5000;
const revoked = new Set<string>();

/** Hủy một phiên (đăng xuất). */
export function revokeSession(sid: string): void {
  if (revoked.size >= MAX_REVOKED) revoked.delete(revoked.values().next().value as string);
  revoked.add(sid);
}

/** Người đang đăng nhập: chữ ký đúng, còn hạn, chưa đăng xuất. */
export function sessionUser(req: Request): SessionClaims | null {
  const c = decodeSession(cookieFrom(req.headers.get("cookie"), SESSION_COOKIE), authSecret());
  return c && !revoked.has(c.sid) ? c : null;
}

/**
 * Chặn gọi chéo trang (CSRF) cho các POST đổi trạng thái: có header Origin thì phải trùng Host mà trình duyệt gửi (trang
 * khác nguồn không đặt được Host). Cookie SameSite=Lax đã chặn phần lớn; đây là lớp thứ hai.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("host") ?? new URL(req.url).host);
  } catch {
    return false;
  }
}

export function forbiddenOrigin(): Response {
  return Response.json({ error: { code: "BAD_ORIGIN" } }, { status: 403, headers: NO_STORE });
}

/** 401, đồng thời xóa cookie hỏng hay đã hủy để trang đăng nhập không tưởng máy này vẫn đang đăng nhập. */
export function authRequired(req: Request): Response {
  const headers = new Headers(NO_STORE);
  for (const c of clearSessionCookies(isSecure(req))) headers.append("Set-Cookie", c);
  return Response.json({ error: { code: "AUTH_REQUIRED" } }, { status: 401, headers });
}
