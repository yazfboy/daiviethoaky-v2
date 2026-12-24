import type { PublicUser } from "@/lib/authProtocol";
import { authRequired, NO_STORE, sessionUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/auth/me: tên, email, ảnh của người đang đăng nhập, đọc từ cookie phiên (Phase 12). Hết phiên → 401 và xóa cookie.
export function GET(req: Request): Response {
  const c = sessionUser(req);
  if (!c) return authRequired(req);
  const user: PublicUser = { name: c.name, email: c.email, picture: c.picture };
  return Response.json({ user }, { headers: NO_STORE });
}
