import { clearSessionCookies, forbiddenOrigin, isSecure, NO_STORE, revokeSession, sameOrigin, sessionUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/dang-xuat: đăng xuất (Phase 12). Xóa cookie phiên và hủy phiên.
export function POST(req: Request): Response {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const c = sessionUser(req);
  if (c) revokeSession(c.sid);
  const headers = new Headers(NO_STORE);
  for (const ck of clearSessionCookies(isSecure(req))) headers.append("Set-Cookie", ck);
  return Response.json({ ok: true }, { headers });
}
