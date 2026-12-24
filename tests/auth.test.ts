import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loginHref, needsLogin, safeNext } from "@/lib/authProtocol";
import { sessionUser, startSession } from "@/lib/server/auth";
import { PENDING_COOKIE } from "@/lib/server/authRoutes";
import { accountId, accountKey, cookieFrom, decodeSession, encodeSession, newSessionId, sealValue, unsealValue } from "@/lib/server/sessionToken";

const SECRET = "khoa-thu-nghiem-dai-it-nhat-32-ky-tu-0123456789";
const BASE = "http://localhost:3001";

function req(path: string, init: RequestInit & { cookie?: string } = {}): Request {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  return new Request(`${BASE}${path}`, { ...init, headers });
}

/** Gom các Set-Cookie của phản hồi thành chuỗi Cookie gửi kèm request sau (bỏ cookie bị xóa). */
function cookiesFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", SECRET);
  vi.stubEnv("RENDER", "");
  vi.stubEnv("TEST_LOGIN_SECRET", "khoa-dang-nhap-thu-1234567890");
  vi.stubEnv("RATE_LIMIT_ENABLED", "false");
  vi.stubEnv("APP_URL", BASE);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mã phiên ký HMAC", () => {
  const claims = () => ({ sid: newSessionId(), uid: accountId("1"), exp: Math.floor(Date.now() / 1000) + 60, name: "Đào Á", email: "a@gmail.com", picture: null });

  it("giải được mã vừa ký, từ chối mã bị sửa, hết hạn hay ký bằng khóa khác", () => {
    const c = claims();
    const token = encodeSession(c, SECRET);
    expect(decodeSession(token, SECRET)).toEqual(c);
    expect(decodeSession(token, `${SECRET}x`)).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace("a@gmail", "b@gmail")).toString("base64url");
    expect(decodeSession(`${forged}.${sig}`, SECRET)).toBeNull();
    expect(decodeSession(token, SECRET, c.exp + 1)).toBeNull();
    expect(decodeSession("rác", SECRET)).toBeNull();
    expect(decodeSession(undefined, SECRET)).toBeNull();
  });

  it("gói tạm có hạn, chống sửa, và không dùng thay cho gói loại khác", () => {
    const t = sealValue("oauth", { a: 1 }, 10, SECRET, 1000);
    expect(unsealValue("oauth", t, SECRET, 1005)).toEqual({ a: 1 });
    expect(unsealValue("oauth", t, SECRET, 1011)).toBeNull();
    expect(unsealValue("oauth", `${t}x`, SECRET, 1005)).toBeNull();
    expect(unsealValue("dang-ky", t, SECRET, 1005)).toBeNull();
    expect(decodeSession(sealValue("dang-ky", claims(), 60, SECRET), SECRET)).toBeNull();
  });

  it("cookie báo hiệu khác nhau giữa hai tài khoản và không lộ mã tài khoản", () => {
    const [a, b] = [accountId("1"), accountId("2")];
    expect(accountKey(a)).toMatch(/^[0-9a-f]{12}$/);
    expect(accountKey(a)).not.toBe(accountKey(b));
    expect(a).not.toContain(accountKey(a));
    expect(accountId("1")).toBe(a);
  });
});

describe("đường quay về sau đăng nhập", () => {
  it("chỉ nhận đường nội bộ", () => {
    expect(safeNext("/tro-chuyen/quang-trung")).toBe("/tro-chuyen/quang-trung");
    expect(safeNext("/lich-su?c=abc")).toBe("/lich-su?c=abc");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("/api/tai-khoan")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(loginHref("/tro-chuyen/ngo-quyen")).toBe("/dang-nhap?tiep=%2Ftro-chuyen%2Fngo-quyen");
    expect(needsLogin("/tro-chuyen/ngo-quyen")).toBe(true);
    expect(needsLogin("/lich-su")).toBe(true);
    expect(needsLogin("/gioi-thieu")).toBe(false);
    expect(needsLogin("/")).toBe(false);
  });
});

describe("API AI không có phiên → 401", () => {
  const routes: Record<string, () => Promise<{ POST: (r: Request) => Promise<Response> | Response }>> = {
    chat: () => import("@/app/api/chat/route"),
    director: () => import("@/app/api/director/route"),
    painting: () => import("@/app/api/painting/route"),
    tts: () => import("@/app/api/tts/route"),
  };
  it.each(Object.keys(routes))("/api/%s", async (name) => {
    const mod = await routes[name]();
    const res = await mod.POST(req(`/api/${name}`, { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } }));
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("AUTH_REQUIRED");
  });

  it("cookie 18+ cũ không còn mở được API", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const res = await POST(req("/api/chat", { method: "POST", body: "{}", cookie: "dvhk_18=1; dvhk_sid=abcdefghijklmnopqrstuv" }));
    expect(res.status).toBe(401);
  });
});

describe("đăng nhập, đồng ý, đăng xuất (máy chủ không lưu gì)", () => {
  const profile = { name: "Người Thử", email: "a@gmail.com", picture: null };
  const pending = (sub = "1") =>
    `${PENDING_COOKIE}=${sealValue("dang-ky", { uid: accountId(sub), profile, next: "/tro-chuyen/quang-trung" }, 900, SECRET)}`;
  const agree = async (cookie: string, init: RequestInit = {}) =>
    (await import("@/app/api/auth/dang-ky/route")).POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie, ...init }));

  it("đồng ý → có phiên, /api/auth/me trả đúng người, API AI qua được bước kiểm phiên", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    expect(dk.GET(req("/api/auth/dang-ky", { cookie: pending() })).status).toBe(200);
    expect(dk.GET(req("/api/auth/dang-ky")).status).toBe(404);
    const refused = await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: false }), cookie: pending() }));
    expect(refused.status).toBe(400);
    expect(refused.headers.getSetCookie()).toEqual([]);

    const ok = await agree(pending());
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { next: string }).next).toBe("/tro-chuyen/quang-trung");
    const session = ok.headers.getSetCookie().find((c) => c.startsWith("dvhk_phien="))!;
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/SameSite=Lax/);
    expect(session).not.toMatch(/Secure/);
    const cookie = cookiesFrom(ok);
    const me = (await import("@/app/api/auth/me/route")).GET(req("/api/auth/me", { cookie }));
    expect(await me.json()).toEqual({ user: profile });
    const chat = await (await import("@/app/api/chat/route")).POST(req("/api/chat", { method: "POST", body: "{}", cookie }));
    expect(chat.status).toBe(400); // qua bước kiểm phiên, thân rỗng nên sai dữ liệu
  });

  it("trên Render cookie phiên có Secure", async () => {
    vi.stubEnv("RENDER", "true");
    const session = (await agree(pending())).headers.getSetCookie().find((c) => c.startsWith("dvhk_phien="))!;
    expect(session).toMatch(/; Secure/);
  });

  it("đăng xuất → bản sao cookie cũ cũng bị chặn ngay", async () => {
    const cookie = cookiesFrom(await agree(pending()));
    const out = (await import("@/app/api/auth/dang-xuat/route")).POST(req("/api/auth/dang-xuat", { method: "POST", cookie }));
    expect(out.headers.getSetCookie().some((c) => c.startsWith("dvhk_phien=;"))).toBe(true);
    expect(out.headers.getSetCookie().some((c) => c.startsWith("dvhk_dy="))).toBe(false);
    const chat = await (await import("@/app/api/chat/route")).POST(req("/api/chat", { method: "POST", body: "{}", cookie }));
    expect(chat.status).toBe(401);
    expect(chat.headers.getSetCookie().some((c) => c.startsWith("dvhk_phien=;"))).toBe(true);
  });

  it("đã đồng ý thì nhớ theo tài khoản trên máy này; xóa dữ liệu trên máy thì hỏi lại", async () => {
    const { hasConsented } = await import("@/lib/server/authRoutes");
    const cookie = cookiesFrom(await agree(pending("1")));
    expect(hasConsented(req("/", { cookie }), accountId("1"))).toBe(true);
    expect(hasConsented(req("/", { cookie }), accountId("2"))).toBe(false);
    expect(hasConsented(req("/", { cookie: "dvhk_dy=gia.mao" }), accountId("1"))).toBe(false);
    const both = cookiesFrom(await agree(`${pending("2")}; ${cookie}`));
    expect(hasConsented(req("/", { cookie: both }), accountId("1"))).toBe(true);
    expect(hasConsented(req("/", { cookie: both }), accountId("2"))).toBe(true);
    const out = (await import("@/app/api/auth/dang-xuat/route")).POST(req("/api/auth/dang-xuat?quen=1", { method: "POST", cookie: both }));
    const after = cookiesFrom(out);
    expect(hasConsented(req("/", { cookie: after }), accountId("2"))).toBe(false);
    expect(hasConsented(req("/", { cookie: after }), accountId("1"))).toBe(true);
  });

  it("gọi chéo trang bị chặn, mở app bằng IP trong mạng nhà thì được", async () => {
    expect((await agree(pending(), { headers: { Origin: "https://evil.example" } })).status).toBe(403);
    expect((await agree(pending(), { headers: { Origin: "http://192.168.0.5:3001", Host: "192.168.0.5:3001" } })).status).toBe(200);
  });

  it("đăng nhập đo kiểm: cần khóa, và luôn tắt trên Render", async () => {
    const thu = await import("@/app/api/auth/thu/route");
    const headers = { "x-test-login": "khoa-dang-nhap-thu-1234567890" };
    expect((await thu.POST(req("/api/auth/thu", { method: "POST" }))).status).toBe(404);
    const good = await thu.POST(req("/api/auth/thu", { method: "POST", headers }));
    expect(good.status).toBe(200);
    const { cookie } = (await good.json()) as { cookie: string };
    expect(sessionUser(req("/", { cookie }))?.email).toBe("do-kiem@thu.localhost");
    vi.stubEnv("RENDER", "true");
    expect((await thu.POST(req("/api/auth/thu", { method: "POST", headers }))).status).toBe(404);
  });

  it("hủy ở trang Google → về trang đăng nhập, không lỗi; thiếu state → mời thử lại", async () => {
    const cb = await import("@/app/api/auth/google/callback/route");
    const cancel = await cb.GET(req("/api/auth/google/callback?error=access_denied&state=x"));
    expect(cancel.headers.get("location")).toBe(`${BASE}/dang-nhap?huy=1`);
    const stale = await cb.GET(req("/api/auth/google/callback?code=x&state=y"));
    expect(stale.headers.get("location")).toBe(`${BASE}/dang-nhap?loi=het-han`);
  });

  it("cookie phiên với tên dài đủ dấu vẫn vừa giới hạn 4 KB", () => {
    const long = { name: "Ễ".repeat(120), email: `${"a".repeat(64)}@${"b".repeat(60)}.com`, picture: `https://lh3.googleusercontent.com/${"x".repeat(300)}` };
    const [session] = startSession(accountId("1"), long, req("/"));
    expect(session.length).toBeLessThan(4000);
    expect(sessionUser(req("/", { cookie: session.split(";")[0] }))?.name).toBe(long.name);
    expect(cookieFrom(session.split(";")[0], "dvhk_phien")).toBeTruthy();
  });
});
