import { timingSafeEqual } from "node:crypto";
import { CONSENT_VERSION, SESSION_COOKIE } from "@/lib/authProtocol";
import { NO_STORE, startSession } from "@/lib/server/auth";
import { getStore, withTimeout } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/thu: đăng nhập dành cho đo kiểm (npm run do:chu-dau, kiểm thử tự động) — Phase 12.
// Chỉ chạy ở máy: có biến RENDER (bản công khai) thì luôn 404, kể cả khi có khóa. Ở máy cũng phải đặt
// TEST_LOGIN_SECRET và gửi đúng khóa trong header "x-test-login".
// Thân (tùy chọn): { "ten": "do-kiem" } để có nhiều tài khoản thử khác nhau (vd kiểm người A không đọc được của B).

const notFound = () => new Response("Not Found", { status: 404, headers: NO_STORE });

function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request): Promise<Response> {
  const expected = process.env.TEST_LOGIN_SECRET?.trim();
  if (process.env.RENDER || !expected || expected.length < 16) return notFound();
  if (!secretMatches(req.headers.get("x-test-login"), expected)) return notFound();
  const store = getStore();
  if (!store) return Response.json({ error: { code: "STORE_UNAVAILABLE" } }, { status: 503, headers: NO_STORE });

  let ten = "do-kiem";
  try {
    const body = (await req.json()) as { ten?: unknown };
    if (typeof body?.ten === "string" && /^[a-z0-9-]{1,30}$/.test(body.ten)) ten = body.ten;
  } catch {
    // không có thân: dùng tên mặc định
  }
  const { user } = await withTimeout(
    store.createUser({
      googleSub: `thu:${ten}`,
      email: `${ten}@thu.localhost`,
      name: `Tài khoản thử ${ten}`,
      picture: null,
      consentVersion: CONSENT_VERSION,
    }),
    15_000,
  );
  const cookies = await startSession(store, user.id, req);
  const token = cookies[0].split(";")[0].slice(SESSION_COOKIE.length + 1);
  const headers = new Headers(NO_STORE);
  for (const c of cookies) headers.append("Set-Cookie", c);
  return Response.json({ ok: true, cookie: `${SESSION_COOKIE}=${token}` }, { headers });
}
