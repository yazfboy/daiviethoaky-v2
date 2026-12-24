import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loginHref, needsLogin, safeNext } from "@/lib/authProtocol";
import { __resetAuthCacheForTest } from "@/lib/server/auth";
import { PENDING_COOKIE } from "@/lib/server/authRoutes";
import { __setStoreForTest } from "@/lib/server/db";
import { createMemoryStore } from "@/lib/server/db/memoryStore";
import { buildMime, encodeHeader, welcomeMail } from "@/lib/server/mail";
import { decodeSession, encodeSession, hashSessionId, newSessionId, sealValue, unsealValue } from "@/lib/server/sessionToken";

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
  vi.stubEnv("MAIL_GOOGLE_REFRESH_TOKEN", "");
  __setStoreForTest(createMemoryStore());
  __resetAuthCacheForTest();
});
afterEach(() => {
  vi.unstubAllEnvs();
  __setStoreForTest(undefined);
});

describe("mã phiên ký HMAC", () => {
  it("giải được mã vừa ký, từ chối mã bị sửa, hết hạn hay ký bằng khóa khác", () => {
    const sid = newSessionId();
    const uid = "0b0d3c4e-1111-4222-8333-444455556666";
    const exp = Math.floor(Date.now() / 1000) + 60;
    const token = encodeSession({ sid, uid, exp }, SECRET);
    expect(decodeSession(token, SECRET)).toEqual({ sid, uid, exp });
    expect(decodeSession(token, `${SECRET}x`)).toBeNull();
    const otherUid = token.replace(uid, "0b0d3c4e-1111-4222-8333-444455556667");
    expect(decodeSession(otherUid, SECRET)).toBeNull();
    expect(decodeSession(token, SECRET, exp + 1)).toBeNull();
    expect(decodeSession("rác", SECRET)).toBeNull();
    expect(decodeSession(undefined, SECRET)).toBeNull();
    expect(hashSessionId(sid)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gói tạm có hạn và chống sửa", () => {
    const t = sealValue({ a: 1 }, 10, SECRET, 1000);
    expect(unsealValue(t, SECRET, 1005)).toEqual({ a: 1 });
    expect(unsealValue(t, SECRET, 1011)).toBeNull();
    expect(unsealValue(`${t}x`, SECRET, 1005)).toBeNull();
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

describe("luồng tài khoản (kho trong bộ nhớ)", () => {
  async function signupCookie(sub = "google-sub-1", email = "a@gmail.com"): Promise<string> {
    const seal = sealValue({ sub, profile: { name: "Người Thử", email, picture: null }, next: "/tro-chuyen/quang-trung" }, 900, SECRET);
    return `${PENDING_COOKIE}=${seal}`;
  }

  it("đồng ý → tạo tài khoản, có phiên; /api/auth/me trả đúng người; API AI qua được bước kiểm phiên", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    const pending = await signupCookie();
    const got = await dk.GET(req("/api/auth/dang-ky", { cookie: pending }));
    expect(got.status).toBe(200);

    const bad = await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: false }), cookie: pending }));
    expect(bad.status).toBe(400);

    const ok = await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: pending }));
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { next: string }).next).toBe("/tro-chuyen/quang-trung");
    const setCookies = ok.headers.getSetCookie();
    const session = setCookies.find((c) => c.startsWith("dvhk_phien="))!;
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/SameSite=Lax/);
    expect(setCookies.some((c) => c.startsWith(`${PENDING_COOKIE}=;`))).toBe(true);
    const cookie = cookiesFrom(ok);

    const me = await (await import("@/app/api/auth/me/route")).GET(req("/api/auth/me", { cookie }));
    expect(me.status).toBe(200);
    expect(((await me.json()) as { user: { email: string } }).user.email).toBe("a@gmail.com");

    // Qua bước kiểm phiên của /api/chat (thân rỗng → 400, không phải 401).
    const chat = await (await import("@/app/api/chat/route")).POST(req("/api/chat", { method: "POST", body: "{}", cookie }));
    expect(chat.status).toBe(400);
  });

  it("đồng ý hai lần cùng tài khoản Google không tạo trùng", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    const pending = await signupCookie("sub-x");
    await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: pending }));
    await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: pending }));
    const { getStore } = await import("@/lib/server/db");
    const u = await getStore()!.findUserByGoogleSub("sub-x");
    expect(u).not.toBeNull();
  });

  it("đăng xuất → API AI và /api/auth/me chặn phiên cũ ngay", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    const ok = await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: await signupCookie() }));
    const cookie = cookiesFrom(ok);
    const out = await (await import("@/app/api/auth/dang-xuat/route")).POST(req("/api/auth/dang-xuat", { method: "POST", cookie }));
    expect(out.status).toBe(200);
    expect(out.headers.getSetCookie().some((c) => c.startsWith("dvhk_phien=;"))).toBe(true);
    const chat = await (await import("@/app/api/chat/route")).POST(req("/api/chat", { method: "POST", body: "{}", cookie }));
    expect(chat.status).toBe(401);
    const me = await (await import("@/app/api/auth/me/route")).GET(req("/api/auth/me", { cookie }));
    expect(me.status).toBe(401);
  });

  it("xóa tài khoản cần xác nhận, xóa xong thì đăng nhập lại như người mới", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    const ok = await dk.POST(req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: await signupCookie("sub-del") }));
    const cookie = cookiesFrom(ok);
    const tk = await import("@/app/api/tai-khoan/route");
    const noConfirm = await tk.DELETE(req("/api/tai-khoan", { method: "DELETE", body: "{}", cookie }));
    expect(noConfirm.status).toBe(400);
    const del = await tk.DELETE(req("/api/tai-khoan", { method: "DELETE", body: JSON.stringify({ xacNhan: "XOA" }), cookie }));
    expect(del.status).toBe(200);
    const { getStore } = await import("@/lib/server/db");
    expect(await getStore()!.findUserByGoogleSub("sub-del")).toBeNull();
    const me = await (await import("@/app/api/auth/me/route")).GET(req("/api/auth/me", { cookie }));
    expect(me.status).toBe(401);
  });

  it("gọi chéo trang (Origin lạ) bị chặn", async () => {
    const dk = await import("@/app/api/auth/dang-ky/route");
    const res = await dk.POST(
      req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: await signupCookie(), headers: { Origin: "https://evil.example" } }),
    );
    expect(res.status).toBe(403);
    const lan = await dk.POST(
      req("/api/auth/dang-ky", { method: "POST", body: JSON.stringify({ dongY: true }), cookie: await signupCookie(), headers: { Origin: "http://192.168.0.5:3001", Host: "192.168.0.5:3001" } }),
    );
    expect(lan.status).toBe(200);
  });

  it("đăng nhập đo kiểm: cần khóa, và luôn tắt trên Render", async () => {
    const thu = await import("@/app/api/auth/thu/route");
    expect((await thu.POST(req("/api/auth/thu", { method: "POST" }))).status).toBe(404);
    const good = await thu.POST(req("/api/auth/thu", { method: "POST", headers: { "x-test-login": "khoa-dang-nhap-thu-1234567890" } }));
    expect(good.status).toBe(200);
    vi.stubEnv("RENDER", "true");
    const onRender = await thu.POST(req("/api/auth/thu", { method: "POST", headers: { "x-test-login": "khoa-dang-nhap-thu-1234567890" } }));
    expect(onRender.status).toBe(404);
  });

  it("hủy ở trang Google → về trang đăng nhập, không lỗi", async () => {
    const cb = await import("@/app/api/auth/google/callback/route");
    const res = await cb.GET(req("/api/auth/google/callback?error=access_denied&state=x"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${BASE}/dang-nhap?huy=1`);
  });
});

describe("mail tiếng Việt", () => {
  it("tiêu đề có dấu mã hóa UTF-8, thân base64 đọc lại đủ dấu", () => {
    const m = welcomeMail("a@gmail.com", "Nguyễn Văn Á", "https://dai-viet-hoa-ky.onrender.com");
    expect(encodeHeader("abc")).toBe("abc");
    const mime = buildMime(m, "x@gmail.com", "ranh-gioi");
    expect(mime).toContain(`Subject: =?UTF-8?B?${Buffer.from(m.subject).toString("base64")}?=`);
    const parts = mime.split("--ranh-gioi");
    const textB64 = parts[1].split("\r\n\r\n")[1].replace(/\r\n/g, "");
    expect(Buffer.from(textB64, "base64").toString("utf8")).toContain("Chào Nguyễn Văn Á,");
    expect(mime).not.toMatch(/\r\nBcc:/);
  });
});
