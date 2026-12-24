import { NO_STORE, startSession } from "@/lib/server/auth";
import { clearTempCookie, consentCookie, forbiddenOrigin, PENDING_COOKIE, sameOrigin, type PendingSeal } from "@/lib/server/authRoutes";
import { rateLimit } from "@/lib/server/requestGuard";
import { authSecret, cookieFrom, unsealValue } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Bước đồng ý, lần đầu một tài khoản đăng nhập trên một máy (Phase 12).
// GET: hồ sơ Google đang chờ (tên, email, ảnh) để trang /dang-ky hiện ra; không có thì 404.
// POST { dongY: true }: xác nhận đủ 18 tuổi và đồng ý thông báo dữ liệu → đăng nhập. Máy chủ không lưu gì.
// DELETE: không đồng ý → bỏ hồ sơ tạm.

function pendingOf(req: Request): PendingSeal | null {
  return unsealValue<PendingSeal>("dang-ky", cookieFrom(req.headers.get("cookie"), PENDING_COOKIE), authSecret());
}

const noPending = () => Response.json({ error: { code: "NO_PENDING" } }, { status: 404, headers: NO_STORE });

export function GET(req: Request): Response {
  const p = pendingOf(req);
  return p ? Response.json({ profile: p.profile, next: p.next }, { headers: NO_STORE }) : noPending();
}

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const limited = rateLimit(req, "account");
  if (limited) return limited;
  const p = pendingOf(req);
  if (!p) return noPending();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if ((body as { dongY?: unknown } | null)?.dongY !== true) {
    return Response.json({ error: { code: "CONSENT_REQUIRED" } }, { status: 400, headers: NO_STORE });
  }
  const headers = new Headers(NO_STORE);
  headers.append("Set-Cookie", clearTempCookie(PENDING_COOKIE, req));
  headers.append("Set-Cookie", consentCookie(req, p.uid, true));
  for (const c of startSession(p.uid, p.profile, req)) headers.append("Set-Cookie", c);
  console.log("[auth] Đăng nhập lần đầu trên một máy.");
  return Response.json({ ok: true, next: p.next }, { headers });
}

export function DELETE(req: Request): Response {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const headers = new Headers(NO_STORE);
  headers.append("Set-Cookie", clearTempCookie(PENDING_COOKIE, req));
  return Response.json({ ok: true }, { headers });
}
