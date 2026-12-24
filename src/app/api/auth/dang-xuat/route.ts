import { clearSessionCookies, isSecure, NO_STORE, revokeSession, sessionUser } from "@/lib/server/auth";
import { consentCookie, forbiddenOrigin, sameOrigin } from "@/lib/server/authRoutes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/dang-xuat: đăng xuất (Phase 12). Xóa cookie phiên và hủy phiên.
// ?quen=1 (nút "Xóa dữ liệu trên máy này"): quên luôn việc đã đồng ý, lần sau đăng nhập ở máy này được hỏi lại từ đầu.
export function POST(req: Request): Response {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const c = sessionUser(req);
  const headers = new Headers(NO_STORE);
  if (c) {
    revokeSession(c.sid);
    if (new URL(req.url).searchParams.get("quen") === "1") headers.append("Set-Cookie", consentCookie(req, c.uid, false));
  }
  for (const ck of clearSessionCookies(isSecure(req))) headers.append("Set-Cookie", ck);
  return Response.json({ ok: true }, { headers });
}
