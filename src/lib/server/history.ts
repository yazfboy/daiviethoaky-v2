import "server-only";

import { authRequired, clearSessionCookies, dbUser, isSecure, NO_STORE, storeUnavailable, type DbUserResult } from "@/lib/server/auth";
import { withTimeout } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/requestGuard";

// Khung chung cho các API lịch sử (Phase 12): kiểm phiên trong CSDL, giới hạn tần suất, CSDL lỗi thì 503.

type Signed = Extract<DbUserResult, { ok: true }>;

export async function withHistoryUser(req: Request, run: (u: { uid: string; store: Signed["store"] }) => Promise<Response>): Promise<Response> {
  const r = await dbUser(req);
  if (!r.ok) return r.status === 401 ? authRequired(clearSessionCookies(isSecure(req))) : storeUnavailable();
  const limited = rateLimit(req, "history", r.claims.uid);
  if (limited) return limited;
  try {
    return await withTimeout(run({ uid: r.claims.uid, store: r.store }), 15_000);
  } catch (e) {
    console.error(`[lich-su] CSDL lỗi: ${(e as Error).message}`);
    return storeUnavailable();
  }
}

export const historyError = (code: string, status: number): Response => Response.json({ error: { code } }, { status, headers: NO_STORE });
export const historyOk = (body: unknown): Response => Response.json(body, { headers: NO_STORE });
