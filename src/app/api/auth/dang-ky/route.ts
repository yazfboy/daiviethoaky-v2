import { CONSENT_VERSION } from "@/lib/authProtocol";
import { NO_STORE, startSession } from "@/lib/server/auth";
import { clearTempCookie, forbiddenOrigin, PENDING_COOKIE, sameOrigin, type PendingSeal } from "@/lib/server/authRoutes";
import { getStore, withTimeout } from "@/lib/server/db";
import { appUrl } from "@/lib/server/googleOAuth";
import { sendMail, welcomeMail } from "@/lib/server/mail";
import { rateLimit } from "@/lib/server/requestGuard";
import { authSecret, cookieFrom, unsealValue } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Bước đồng ý lần đầu đăng nhập (Phase 12).
// GET: hồ sơ Google đang chờ (tên, email, ảnh) để trang /dang-ky hiện ra; không có thì 404.
// POST { dongY: true }: người dùng xác nhận đủ 18 tuổi và đồng ý thông báo dữ liệu → tạo tài khoản, tạo phiên,
//   gửi mail xác nhận (không chờ mail; mail lỗi chỉ ghi log).
// DELETE: không đồng ý → bỏ hồ sơ tạm, không lưu gì.

function pendingOf(req: Request): PendingSeal | null {
  return unsealValue<PendingSeal>(cookieFrom(req.headers.get("cookie"), PENDING_COOKIE), authSecret());
}

export function GET(req: Request): Response {
  const p = pendingOf(req);
  if (!p) return Response.json({ error: { code: "NO_PENDING" } }, { status: 404, headers: NO_STORE });
  return Response.json({ profile: p.profile, next: p.next }, { headers: NO_STORE });
}

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const limited = rateLimit(req, "account");
  if (limited) return limited;
  const p = pendingOf(req);
  if (!p) return Response.json({ error: { code: "NO_PENDING" } }, { status: 404, headers: NO_STORE });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if ((body as { dongY?: unknown } | null)?.dongY !== true) {
    return Response.json({ error: { code: "CONSENT_REQUIRED" } }, { status: 400, headers: NO_STORE });
  }
  const store = getStore();
  if (!store) return Response.json({ error: { code: "STORE_UNAVAILABLE" } }, { status: 503, headers: NO_STORE });

  try {
    const { user, created } = await withTimeout(
      store.createUser({ googleSub: p.sub, ...p.profile, consentVersion: CONSENT_VERSION }),
      15_000,
    );
    const cookies = await startSession(store, user.id, req);
    if (created) {
      console.log("[auth] Tạo tài khoản mới.");
      void sendMail(welcomeMail(user.email, user.name, appUrl(req))).then((ok) => {
        if (ok) void store.markWelcomeMail(user.id).catch(() => {});
      });
    }
    const headers = new Headers(NO_STORE);
    headers.append("Set-Cookie", clearTempCookie(PENDING_COOKIE, req));
    for (const c of cookies) headers.append("Set-Cookie", c);
    return Response.json({ ok: true, next: p.next }, { headers });
  } catch (e) {
    console.error(`[auth] Không tạo được tài khoản: ${(e as Error).message}`);
    return Response.json({ error: { code: "STORE_UNAVAILABLE" } }, { status: 503, headers: NO_STORE });
  }
}

export function DELETE(req: Request): Response {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const headers = new Headers(NO_STORE);
  headers.append("Set-Cookie", clearTempCookie(PENDING_COOKIE, req));
  return Response.json({ ok: true }, { headers });
}
