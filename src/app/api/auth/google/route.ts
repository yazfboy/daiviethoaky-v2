import { generateCodeVerifier, generateState } from "arctic";
import { safeNext } from "@/lib/authProtocol";
import { backToLogin, OAUTH_COOKIE, OAUTH_TTL_SEC, tempCookie } from "@/lib/server/authRoutes";
import { GOOGLE_SCOPES, googleClient } from "@/lib/server/googleOAuth";
import { rateLimit } from "@/lib/server/requestGuard";
import { authSecret, sealValue } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/auth/google?tiep=<đường dẫn>: bắt đầu đăng nhập Google (Phase 12).
// Giữ state + mã PKCE + nơi quay về trong cookie tạm đã ký (10 phút), rồi chuyển sang trang chọn tài khoản của Google.

export function GET(req: Request): Response {
  const next = safeNext(new URL(req.url).searchParams.get("tiep"));
  if (rateLimit(req, "login")) return backToLogin(req, "loi=nhieu", next);
  const google = googleClient(req);
  const secret = authSecret();
  if (!google || !secret) {
    console.error("[auth] Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / AUTH_SECRET.");
    return backToLogin(req, "loi=cau-hinh", next);
  }
  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, verifier, GOOGLE_SCOPES);
  url.searchParams.set("prompt", "select_account");
  const seal = sealValue("oauth", { state, verifier, next }, OAUTH_TTL_SEC, secret);
  const headers = new Headers({ Location: url.toString(), "Cache-Control": "no-store" });
  headers.append("Set-Cookie", tempCookie(OAUTH_COOKIE, seal, OAUTH_TTL_SEC, req, "/api/auth"));
  return new Response(null, { status: 302, headers });
}
