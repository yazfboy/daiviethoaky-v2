import "server-only";

import { LOGIN_HINT_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE_SEC } from "@/lib/authProtocol";
import { getStore, withTimeout, type Store } from "@/lib/server/db";
import {
  accountKey,
  authSecret,
  cookieFrom,
  decodeSession,
  encodeSession,
  hashSessionId,
  newSessionId,
  type SessionClaims,
} from "@/lib/server/sessionToken";

// Phiên đăng nhập phía máy chủ (Phase 12).
//
// Hai mức kiểm:
// - aiUser(): cho /api/chat, /api/director, /api/painting, /api/tts. Chỉ kiểm chữ ký cookie (không đợi CSDL) nên không
//   làm chậm chữ đầu và vẫn chạy khi CSDL đang ngủ hay lỗi. Phiên đã đăng xuất / tài khoản đã xóa bị chặn ngay nếu
//   cùng tiến trình đã biết (bộ nhớ thu hồi), còn không thì kiểm CSDL ở nền và chặn từ lượt sau.
// - dbUser(): cho API tài khoản và lịch sử (đằng nào cũng cần CSDL). Kiểm phiên trong CSDL trước khi làm gì.

export const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Có dùng cookie Secure không: chạy https (Render) thì có, http://localhost thì không. */
export function isSecure(req: Request): boolean {
  if (process.env.RENDER) return true;
  return new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
}

function cookieAttrs(secure: boolean, maxAge: number, httpOnly: boolean): string {
  return `Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnly ? "; HttpOnly" : ""}${secure ? "; Secure" : ""}`;
}

export function sessionCookies(token: string, uid: string, secure: boolean): string[] {
  return [
    `${SESSION_COOKIE}=${token}; ${cookieAttrs(secure, SESSION_MAX_AGE_SEC, true)}`,
    `${LOGIN_HINT_COOKIE}=${accountKey(uid)}; ${cookieAttrs(secure, SESSION_MAX_AGE_SEC, false)}`,
  ];
}

export function clearSessionCookies(secure: boolean): string[] {
  return [
    `${SESSION_COOKIE}=; ${cookieAttrs(secure, 0, true)}`,
    `${LOGIN_HINT_COOKIE}=; ${cookieAttrs(secure, 0, false)}`,
  ];
}

/** Tạo phiên mới trong CSDL, trả các header Set-Cookie. */
export async function startSession(store: Store, userId: string, req: Request): Promise<string[]> {
  const secret = authSecret();
  if (!secret) throw new Error("Thiếu AUTH_SECRET");
  const sid = newSessionId();
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC;
  await withTimeout(store.createSession({ idHash: hashSessionId(sid), userId, expiresAt: new Date(exp * 1000) }), 12_000);
  return sessionCookies(encodeSession({ sid, uid: userId, exp }, secret), userId, isSecure(req));
}

/** Đọc và kiểm chữ ký cookie phiên (không gọi CSDL). */
export function sessionClaims(req: Request): SessionClaims | null {
  return decodeSession(cookieFrom(req.headers.get("cookie"), SESSION_COOKIE), authSecret());
}

// ---- Bộ nhớ thu hồi và trạng thái phiên đã kiểm (trong tiến trình) ----

const MAX_ENTRIES = 5000;
const ALIVE_TTL_MS = 60_000;
const revoked = new Set<string>();
const checked = new Map<string, { alive: boolean; at: number }>();
const inFlight = new Set<string>();

function remember(hash: string, alive: boolean): void {
  if (checked.size >= MAX_ENTRIES) checked.delete(checked.keys().next().value as string);
  checked.set(hash, { alive, at: Date.now() });
  if (!alive) {
    if (revoked.size >= MAX_ENTRIES) revoked.delete(revoked.values().next().value as string);
    revoked.add(hash);
  }
}

/** Đánh dấu phiên đã bị hủy (đăng xuất, xóa tài khoản) để các API AI chặn ngay. */
export function revokeSession(sid: string): void {
  remember(hashSessionId(sid), false);
}

function checkInBackground(hash: string, uid: string): void {
  const store = getStore();
  if (!store || inFlight.has(hash)) return;
  inFlight.add(hash);
  void withTimeout(store.sessionAlive(hash, uid), 15_000)
    .then((alive) => remember(hash, alive))
    .catch(() => {
      // CSDL đang ngủ hay lỗi: không kết luận gì, lần sau kiểm lại.
    })
    .finally(() => inFlight.delete(hash));
}

/** Người dùng cho các API AI: chữ ký hợp lệ và chưa biết là đã thu hồi. Không bao giờ đợi CSDL. */
export function aiUser(req: Request): SessionClaims | null {
  const c = sessionClaims(req);
  if (!c) return null;
  const hash = hashSessionId(c.sid);
  if (revoked.has(hash)) return null;
  const known = checked.get(hash);
  if (!known || Date.now() - known.at > ALIVE_TTL_MS) checkInBackground(hash, c.uid);
  return c;
}

export type DbUserResult = { ok: true; claims: SessionClaims; store: Store } | { ok: false; status: 401 | 503 };

/** Người dùng cho API cần CSDL: kiểm phiên trong CSDL. */
export async function dbUser(req: Request, timeoutMs = 12_000): Promise<DbUserResult> {
  const c = sessionClaims(req);
  if (!c) return { ok: false, status: 401 };
  const hash = hashSessionId(c.sid);
  if (revoked.has(hash)) return { ok: false, status: 401 };
  const store = getStore();
  if (!store) return { ok: false, status: 503 };
  try {
    const alive = await withTimeout(store.sessionAlive(hash, c.uid), timeoutMs);
    remember(hash, alive);
    return alive ? { ok: true, claims: c, store } : { ok: false, status: 401 };
  } catch (e) {
    console.error(`[auth] Không kiểm được phiên: ${(e as Error).message}`);
    return { ok: false, status: 503 };
  }
}

export function authRequired(extraCookies: string[] = []): Response {
  const headers = new Headers(NO_STORE);
  for (const c of extraCookies) headers.append("Set-Cookie", c);
  return Response.json({ error: { code: "AUTH_REQUIRED" } }, { status: 401, headers });
}

export function storeUnavailable(): Response {
  return Response.json({ error: { code: "STORE_UNAVAILABLE" } }, { status: 503, headers: NO_STORE });
}

/** Chỉ cho test. */
export function __resetAuthCacheForTest(): void {
  revoked.clear();
  checked.clear();
  inFlight.clear();
}
