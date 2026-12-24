import "server-only";

import { loginHref, safeNext, type PendingProfile } from "@/lib/authProtocol";
import { isSecure } from "@/lib/server/auth";
import { appUrl } from "@/lib/server/googleOAuth";

// Tiện ích chung cho các route đăng nhập (Phase 12).

/** Cookie tạm của bước OAuth (state, PKCE, nơi quay về): 10 phút, chỉ gửi kèm /api/auth. */
export const OAUTH_COOKIE = "dvhk_oauth";
export const OAUTH_TTL_SEC = 600;
/** Cookie tạm giữ hồ sơ Google chờ người dùng đồng ý (chưa tạo tài khoản): 15 phút. */
export const PENDING_COOKIE = "dvhk_dk";
export const PENDING_TTL_SEC = 900;

/** Nội dung cookie tạm PENDING_COOKIE. */
export interface PendingSeal {
  sub: string;
  profile: PendingProfile;
  next: string;
}

export function tempCookie(name: string, value: string, maxAge: number, req: Request, path = "/"): string {
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; SameSite=Lax; HttpOnly${isSecure(req) ? "; Secure" : ""}`;
}

export function clearTempCookie(name: string, req: Request, path = "/"): string {
  return tempCookie(name, "", 0, req, path);
}

/** Chuyển hướng 302 tới một đường nội bộ, kèm các cookie. */
export function redirectTo(req: Request, path: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: `${appUrl(req)}${path}`, "Cache-Control": "no-store" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

/** Về trang đăng nhập kèm mã lý do (huy, loi) và nơi định tới. */
export function backToLogin(req: Request, reason: string, next: string, cookies: string[] = []): Response {
  const base = loginHref(safeNext(next));
  return redirectTo(req, `${base}${base.includes("?") ? "&" : "?"}${reason}`, cookies);
}

/**
 * Chặn gọi chéo trang (CSRF) cho các POST/DELETE đổi trạng thái: có header Origin thì phải trùng nguồn của app.
 * Cookie SameSite=Lax đã chặn phần lớn; đây là lớp thứ hai.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (origin === appUrl(req)) return true;
  // Mở app bằng địa chỉ khác APP_URL (vd IP trong mạng nhà để thử trên điện thoại): so với Host mà trình duyệt gửi,
  // trang khác nguồn không đặt được header này. req.url không dùng được vì Next đổi tên máy thành localhost.
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function forbiddenOrigin(): Response {
  return Response.json({ error: { code: "BAD_ORIGIN" } }, { status: 403, headers: { "Cache-Control": "no-store" } });
}
