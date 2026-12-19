import "server-only";

import { decodeIdToken, Google } from "arctic";

// Đăng nhập Google (Phase 12): luồng authorization code + PKCE qua thư viện arctic.
// Chỉ xin openid, email, profile (quyền cơ bản, không cần Google xác minh app). Không giữ mã truy cập của Google:
// đọc hồ sơ trong ID token một lần rồi bỏ.

export const GOOGLE_SCOPES = ["openid", "email", "profile"];
export const CALLBACK_PATH = "/api/auth/google/callback";

/** Địa chỉ gốc của app: APP_URL (bắt buộc trên Render vì máy chủ đứng sau proxy), không có thì lấy từ request. */
export function appUrl(req: Request, env: Record<string, string | undefined> = process.env): string {
  const fromEnv = env.APP_URL?.trim().replace(/\/+$/, "");
  return fromEnv || new URL(req.url).origin;
}

export function googleClient(req: Request, env: Record<string, string | undefined> = process.env): Google | null {
  const id = env.GOOGLE_CLIENT_ID?.trim();
  const secret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  return new Google(id, secret, `${appUrl(req, env)}${CALLBACK_PATH}`);
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}

/** Đọc hồ sơ từ ID token (nhận thẳng từ máy chủ token của Google qua TLS nên không cần kiểm chữ ký lại). */
export function profileFromIdToken(idToken: string): GoogleProfile | null {
  const claims = decodeIdToken(idToken) as Record<string, unknown>;
  const sub = typeof claims.sub === "string" ? claims.sub : "";
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (!sub || !email || claims.email_verified === false) return null;
  const rawName = typeof claims.name === "string" ? claims.name.trim() : "";
  const picture = typeof claims.picture === "string" && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(claims.picture) ? claims.picture : null;
  return { sub, email, name: (rawName || email.split("@")[0]).slice(0, 120), picture };
}
