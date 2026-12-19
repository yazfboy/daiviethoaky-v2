import type { PublicUser } from "@/lib/authProtocol";
import { authRequired, clearSessionCookies, dbUser, isSecure, NO_STORE, storeUnavailable } from "@/lib/server/auth";
import { withTimeout } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/auth/me: tài khoản đang đăng nhập (tên, email, ảnh) cho thanh trên cùng (Phase 12).
// Phiên hết hạn / đã đăng xuất / tài khoản đã xóa → 401 và xóa cookie. CSDL đang ngủ hay lỗi → 503 (giữ cookie).

export async function GET(req: Request): Promise<Response> {
  const r = await dbUser(req);
  if (!r.ok) return r.status === 401 ? authRequired(clearSessionCookies(isSecure(req))) : storeUnavailable();
  try {
    const u = await withTimeout(r.store.getUser(r.claims.uid), 12_000);
    if (!u) return authRequired(clearSessionCookies(isSecure(req)));
    const user: PublicUser = { name: u.name, email: u.email, picture: u.picture };
    return Response.json({ user }, { headers: NO_STORE });
  } catch {
    return storeUnavailable();
  }
}
