import { authRequired, clearSessionCookies, dbUser, isSecure, NO_STORE, revokeSession, storeUnavailable } from "@/lib/server/auth";
import { forbiddenOrigin, sameOrigin } from "@/lib/server/authRoutes";
import { withTimeout } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// DELETE /api/tai-khoan { xacNhan: "XOA" }: xóa tài khoản và mọi dữ liệu của tài khoản trên máy chủ (Phase 12).
// Bảng con (phiên, lịch sử, góp ý) xóa theo dây chuyền. Đăng nhập lại bằng Google thì như người mới.

export async function DELETE(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const r = await dbUser(req);
  if (!r.ok) return r.status === 401 ? authRequired(clearSessionCookies(isSecure(req))) : storeUnavailable();
  const limited = rateLimit(req, "account", r.claims.uid);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if ((body as { xacNhan?: unknown } | null)?.xacNhan !== "XOA") {
    return Response.json({ error: { code: "CONFIRM_REQUIRED" } }, { status: 400, headers: NO_STORE });
  }
  try {
    await withTimeout(r.store.deleteUser(r.claims.uid), 15_000);
  } catch (e) {
    console.error(`[auth] Không xóa được tài khoản: ${(e as Error).message}`);
    return storeUnavailable();
  }
  revokeSession(r.claims.sid);
  console.log("[auth] Đã xóa một tài khoản và toàn bộ dữ liệu.");
  const headers = new Headers(NO_STORE);
  for (const c of clearSessionCookies(isSecure(req))) headers.append("Set-Cookie", c);
  return Response.json({ ok: true }, { headers });
}
