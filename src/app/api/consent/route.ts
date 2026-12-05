import { randomBytes } from "node:crypto";
import { CONSENT_COOKIE, CONSENT_MAX_AGE_SEC, SESSION_COOKIE } from "@/lib/guardProtocol";
import { sessionId } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/consent: người dùng bấm "Tôi đủ 18 tuổi, vào trò chuyện" (Phase 7).
// Đặt cookie xác nhận (giữ 1 năm, trình duyệt đọc được để không hỏi lại) và mã phiên ngẫu nhiên HttpOnly để đếm
// giới hạn tần suất. Mã phiên không gắn với danh tính nào, server không lưu gì khác.

export function POST(req: Request): Response {
  const secure = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const attrs = `Path=/; Max-Age=${CONSENT_MAX_AGE_SEC}; SameSite=Lax${secure ? "; Secure" : ""}`;
  const headers = new Headers({ "Cache-Control": "no-store" });
  headers.append("Set-Cookie", `${CONSENT_COOKIE}=1; ${attrs}`);
  if (!sessionId(req)) headers.append("Set-Cookie", `${SESSION_COOKIE}=${randomBytes(18).toString("base64url")}; ${attrs}; HttpOnly`);
  return Response.json({ ok: true }, { headers });
}
