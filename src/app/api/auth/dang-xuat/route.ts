import { clearSessionCookies, isSecure, NO_STORE, revokeSession, sessionClaims } from "@/lib/server/auth";
import { forbiddenOrigin, sameOrigin } from "@/lib/server/authRoutes";
import { getStore, withTimeout } from "@/lib/server/db";
import { hashSessionId } from "@/lib/server/sessionToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/dang-xuat: đăng xuất (Phase 12). Xóa cookie ngay; phiên bị thu hồi trong tiến trình (API AI chặn
// ngay) và xóa khỏi CSDL nếu CSDL trả lời kịp. CSDL lỗi thì vẫn đăng xuất được ở máy này.

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const c = sessionClaims(req);
  if (c) {
    revokeSession(c.sid);
    const store = getStore();
    if (store) {
      try {
        await withTimeout(store.deleteSession(hashSessionId(c.sid)), 5_000);
      } catch (e) {
        console.error(`[auth] Không xóa được phiên trong CSDL: ${(e as Error).message}`);
      }
    }
  }
  const headers = new Headers(NO_STORE);
  for (const ck of clearSessionCookies(isSecure(req))) headers.append("Set-Cookie", ck);
  return Response.json({ ok: true }, { headers });
}
