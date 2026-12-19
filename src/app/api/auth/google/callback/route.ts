import { safeNext } from "@/lib/authProtocol";
import { startSession } from "@/lib/server/auth";
import {
  backToLogin,
  clearTempCookie,
  OAUTH_COOKIE,
  PENDING_COOKIE,
  PENDING_TTL_SEC,
  redirectTo,
  type PendingSeal,
  tempCookie,
} from "@/lib/server/authRoutes";
import { getStore, withTimeout } from "@/lib/server/db";
import { googleClient, profileFromIdToken } from "@/lib/server/googleOAuth";
import { authSecret, cookieFrom, sealValue, unsealValue } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/auth/google/callback: Google trả người dùng về (Phase 12).
// - Bấm Hủy ở trang Google (?error=access_denied) → về trang đăng nhập, báo nhẹ, không lỗi.
// - Tài khoản đã có → tạo phiên, về đúng nơi định tới.
// - Lần đầu → CHƯA tạo tài khoản: giữ hồ sơ Google trong cookie tạm đã ký (15 phút) rồi sang /dang-ky để người dùng
//   đọc thông báo dữ liệu và xác nhận 18+. Không đồng ý thì không có gì được lưu.

interface OAuthSeal {
  state: string;
  verifier: string;
  next: string;
}

const log = (msg: string) => console.log(`[auth] ${msg}`);

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const secret = authSecret();
  const saved = unsealValue<OAuthSeal>(cookieFrom(req.headers.get("cookie"), OAUTH_COOKIE), secret);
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

  const store = getStore();
  if (!store) return backToLogin(req, "loi=csdl", next, [clearOAuth]);
  try {
    const user = await withTimeout(store.findUserByGoogleSub(profile.sub), 15_000);
    if (user) {
      if (user.email !== profile.email || user.name !== profile.name || user.picture !== profile.picture) {
        void store.updateProfile(user.id, profile).catch(() => {});
      }
      const cookies = await startSession(store, user.id, req);
      log("Đăng nhập lại.");
      return redirectTo(req, next, [clearOAuth, ...cookies]);
    }
  } catch (e) {
    log(`CSDL lỗi khi đăng nhập: ${(e as Error).message}`);
    return backToLogin(req, "loi=csdl", next, [clearOAuth]);
  }

  const pending: PendingSeal = {
    sub: profile.sub,
    profile: { name: profile.name, email: profile.email, picture: profile.picture },
    next,
  };
  return redirectTo(req, "/dang-ky", [clearOAuth, tempCookie(PENDING_COOKIE, sealValue(pending, PENDING_TTL_SEC, secret), PENDING_TTL_SEC, req)]);
}
