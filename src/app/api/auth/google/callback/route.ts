import { safeNext } from "@/lib/authProtocol";
import { startSession } from "@/lib/server/auth";
import {
  backToLogin,
  clearTempCookie,
  OAUTH_COOKIE,
  PENDING_COOKIE,
  PENDING_TTL_SEC,
  consentCookie,
  hasConsented,
  redirectTo,
  type PendingSeal,
  tempCookie,
} from "@/lib/server/authRoutes";
import { googleClient, profileFromIdToken } from "@/lib/server/googleOAuth";
import { accountId, authSecret, cookieFrom, sealValue, unsealValue } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/auth/google/callback: Google trả người dùng về (Phase 12).
// - Bấm Hủy ở trang Google (?error=access_denied) → về trang đăng nhập, báo nhẹ, không lỗi.
// - Máy này đã từng đồng ý với tài khoản đó → đăng nhập, về đúng nơi định tới.
// - Lần đầu trên máy này → chưa đăng nhập: giữ hồ sơ Google trong cookie tạm đã ký (15 phút) rồi sang /dang-ky để người
//   dùng đọc thông báo dữ liệu và xác nhận 18+.

interface OAuthSeal {
  state: string;
  verifier: string;
  next: string;
}

const log = (msg: string) => console.log(`[auth] ${msg}`);

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const secret = authSecret();
  const saved = unsealValue<OAuthSeal>("oauth", cookieFrom(req.headers.get("cookie"), OAUTH_COOKIE), secret);
  const next = safeNext(saved?.next);
  const clearOAuth = clearTempCookie(OAUTH_COOKIE, req, "/api/auth");

  const err = url.searchParams.get("error");
  if (err) {
    log(err === "access_denied" ? "Người dùng hủy ở trang Google." : `Google trả lỗi: ${err.slice(0, 60)}`);
    return backToLogin(req, err === "access_denied" ? "huy=1" : "loi=google", next, [clearOAuth]);
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!saved || !code || !state || state !== saved.state) {
    return backToLogin(req, "loi=het-han", next, [clearOAuth]);
  }
  const google = googleClient(req);
  if (!google || !secret) return backToLogin(req, "loi=cau-hinh", next, [clearOAuth]);

  let profile;
  try {
    const tokens = await google.validateAuthorizationCode(code, saved.verifier);
    profile = profileFromIdToken(tokens.idToken());
  } catch (e) {
    log(`Đổi mã Google thất bại: ${(e as Error).message.slice(0, 120)}`);
    return backToLogin(req, "loi=google", next, [clearOAuth]);
  }
  if (!profile) return backToLogin(req, "loi=google", next, [clearOAuth]);

  const uid = accountId(profile.sub);
  const user = { name: profile.name, email: profile.email, picture: profile.picture };
  if (hasConsented(req, uid)) {
    log("Đăng nhập lại.");
    // Ghi lại cookie đồng ý để gia hạn thêm 1 năm.
    return redirectTo(req, next, [clearOAuth, consentCookie(req, uid, true), ...startSession(uid, user, req)]);
  }
  const pending: PendingSeal = { uid, profile: user, next };
  return redirectTo(req, "/dang-ky", [
    clearOAuth,
    tempCookie(PENDING_COOKIE, sealValue("dang-ky", pending, PENDING_TTL_SEC, secret), PENDING_TTL_SEC, req),
  ]);
}
