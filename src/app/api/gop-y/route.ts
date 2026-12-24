import { readFeedback } from "@/lib/feedbackProtocol";
import { authRequired, dbUser, NO_STORE, sessionClaims, storeUnavailable } from "@/lib/server/auth";
import { forbiddenOrigin, sameOrigin } from "@/lib/server/authRoutes";
import { getStore, withTimeout } from "@/lib/server/db";
import { feedbackMail, sendMail } from "@/lib/server/mail";
import { rateLimit } from "@/lib/server/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/gop-y: góp ý chung (chưa đăng nhập vẫn gửi được) hoặc báo sai sử một lời đáp (phải đăng nhập), Phase 12.
// Lưu vào CSDL rồi gửi mail cho nhóm. CSDL lỗi thì vẫn thử gửi mail; chỉ báo lỗi cho người dùng khi cả hai đều hỏng.

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  let raw: unknown = null;
  try {
    const body = await req.text();
    if (body.length <= 40_000) raw = JSON.parse(body);
  } catch {
    // không phải JSON
  }
  const f = readFeedback(raw);
  if (!f) return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400, headers: NO_STORE });

  const claims = sessionClaims(req);
  if (f.kind === "sai-su" && !claims) return authRequired();
  const limited = rateLimit(req, "feedback", claims?.uid);
  if (limited) return limited;

  const at = new Date();
  const store = getStore();
  let email: string | null = null;
  let userId: string | null = null;
  let id: string | null = null;
  if (claims) {
    const u = await dbUser(req, 8_000);
    // Phiên đã đăng xuất hay tài khoản đã xóa: báo sai sử thì mời đăng nhập lại, góp ý chung thì coi như khách.
    if (!u.ok && u.status === 401 && f.kind === "sai-su") return authRequired();
    if (u.ok) userId = claims.uid;
  }
  try {
    if (store) {
      if (userId) email = (await withTimeout(store.getUser(userId), 8_000))?.email ?? null;
      id = await withTimeout(store.addFeedback({ userId, ...f }), 8_000);
    }
  } catch (e) {
    console.error(`[gop-y] Chưa lưu được góp ý vào CSDL: ${(e as Error).message}`);
  }

  const to = process.env.FEEDBACK_TO?.trim() || process.env.MAIL_FROM?.trim();
  const mail = async (): Promise<boolean> => {
    if (!to) {
      console.warn("[gop-y] Chưa đặt FEEDBACK_TO: góp ý không gửi mail được.");
      return false;
    }
    const ok = await sendMail(feedbackMail(to, f, at, email));
    if (ok && id && store) await store.markFeedbackMailed(id).catch(() => {});
    return ok;
  };
  // Đã lưu thì trả lời ngay, mail gửi ở nền. Chưa lưu được thì phải đợi mail mới biết góp ý có tới nhóm không.
  if (id) void mail();
  else if (!(await mail())) return storeUnavailable();
  return Response.json({ ok: true }, { headers: NO_STORE });
}
