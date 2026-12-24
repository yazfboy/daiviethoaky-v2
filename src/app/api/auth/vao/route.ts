import { ACCOUNT_KEY_RE } from "@/lib/authProtocol";
import { forbiddenOrigin, NO_STORE, sameOrigin, startSession } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/vao { key, dongY: true }: cấp phiên cho một tài khoản trên máy người dùng (Phase 12).
// Trình duyệt tự kiểm mật khẩu trước khi gọi; mật khẩu và tên tài khoản không bao giờ gửi lên đây. dongY: người dùng đã xác
// nhận đủ 18 tuổi và đồng ý thông báo dữ liệu (nhớ trong tài khoản lúc tạo).
export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const limited = rateLimit(req, "login");
  if (limited) return limited;
  const body = (await req.json().catch(() => null)) as { key?: unknown; dongY?: unknown } | null;
  if (typeof body?.key !== "string" || !ACCOUNT_KEY_RE.test(body.key)) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400, headers: NO_STORE });
  }
  if (body.dongY !== true) {
    return Response.json({ error: { code: "CONSENT_REQUIRED" } }, { status: 400, headers: NO_STORE });
  }
  const headers = new Headers(NO_STORE);
  for (const c of startSession(body.key, req)) headers.append("Set-Cookie", c);
  return Response.json({ ok: true }, { headers });
}
