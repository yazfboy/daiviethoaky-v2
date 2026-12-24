import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_SCRIPT, loginHref, needsLogin, safeNext } from "@/lib/authProtocol";
import { sessionUser } from "@/lib/server/auth";
import { limiter } from "@/lib/server/rateLimit";
import { authSecret, decodeSession, encodeSession, newSessionId } from "@/lib/server/sessionToken";

const SECRET = "khoa-thu-nghiem-dai-it-nhat-32-ky-tu-0123456789";
const BASE = "http://localhost:3001";
const KEY = "0123456789ab";

function req(path: string, init: RequestInit & { cookie?: string } = {}): Request {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  return new Request(`${BASE}${path}`, { ...init, headers });
}

/** Gom các Set-Cookie của phản hồi thành chuỗi Cookie gửi kèm request sau (bỏ cookie bị xóa). */
const cookiesFrom = (res: Response): string =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", SECRET);
  vi.stubEnv("RENDER", "");
  vi.stubEnv("RATE_LIMIT_ENABLED", "false");
  limiter.reset();
});
afterEach(() => vi.unstubAllEnvs());

describe("cookie phiên ký HMAC", () => {
  const claims = () => ({ sid: newSessionId(), key: KEY, exp: Math.floor(Date.now() / 1000) + 60 });

  it("giải được mã vừa ký, từ chối mã bị sửa, hết hạn hay ký bằng khóa khác", () => {
    const c = claims();
    const token = encodeSession(c, SECRET);
    expect(decodeSession(token, SECRET)).toEqual(c);
    expect(decodeSession(token, `${SECRET}x`)).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace(KEY, "ffffffffffff")).toString("base64url");
    expect(decodeSession(`${forged}.${sig}`, SECRET)).toBeNull();
    expect(decodeSession(token, SECRET, c.exp + 1)).toBeNull();
    expect(decodeSession("rác", SECRET)).toBeNull();
    expect(decodeSession(undefined, SECRET)).toBeNull();
  });

  it("không khai AUTH_SECRET: suy ra khóa ổn định từ khóa máy chủ có sẵn, không để lộ khóa gốc", () => {
    const env = { RENDER: "true", PAINTING_BRIEF_SECRET: "khoa-tranh" };
    expect(authSecret(env)).toBe(authSecret({ ...env }));
    expect(authSecret(env)).not.toContain("khoa-tranh");
    expect(authSecret(env)).not.toBe(authSecret({ RENDER: "true", PAINTING_BRIEF_SECRET: "khoa-khac" }));
    expect(authSecret({ GEMINI_API_KEYS: "k1" }).length).toBeGreaterThanOrEqual(32);
    expect(authSecret({})).toBe(authSecret({}));
  });

  it("script đầu trang nhận ra máy đang đăng nhập", () => {
    const run = (cookie: string) => {
      const dataset: Record<string, string> = {};
      new Function("document", AUTH_SCRIPT)({ cookie, documentElement: { dataset } });
      return dataset.auth;
    };
    expect(run(`a=1; dvhk_dn=${KEY}`)).toBe("1");
    expect(run("dvhk_dn=1")).toBe("0");
    expect(run("")).toBe("0");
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

describe("cấp phiên và đăng xuất", () => {
  const enter = async (body: unknown, init: RequestInit = {}) =>
    (await import("@/app/api/auth/vao/route")).POST(req("/api/auth/vao", { method: "POST", body: JSON.stringify(body), ...init }));
  const chat = async (cookie: string) => (await import("@/app/api/chat/route")).POST(req("/api/chat", { method: "POST", body: "{}", cookie }));

  it("mã sai hay chưa đồng ý 18+ thì không cấp phiên", async () => {
    for (const body of [null, {}, { key: "x", dongY: true }, { key: `${KEY}; Domain=evil`, dongY: true }, { key: KEY }, { key: KEY, dongY: "true" }]) {
      const res = await enter(body);
      expect(res.status).toBe(400);
      expect(res.headers.getSetCookie()).toEqual([]);
    }
  });

  it("cấp phiên HttpOnly, API AI qua được bước kiểm phiên; trên Render có Secure", async () => {
    const ok = await enter({ key: KEY, dongY: true });
    expect(ok.status).toBe(200);
    const session = ok.headers.getSetCookie().find((c) => c.startsWith("dvhk_phien="))!;
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/SameSite=Lax/);
    expect(session).not.toMatch(/Secure/);
    const cookie = cookiesFrom(ok);
    expect(sessionUser(req("/", { cookie }))?.key).toBe(KEY);
    expect((await chat(cookie)).status).toBe(400); // qua bước kiểm phiên, thân rỗng nên sai dữ liệu
    vi.stubEnv("RENDER", "true");
    const onRender = await enter({ key: KEY, dongY: true });
    expect(onRender.headers.getSetCookie().every((c) => /; Secure/.test(c))).toBe(true);
  });

  it("đăng xuất → bản sao cookie cũ cũng bị chặn ngay", async () => {
    const cookie = cookiesFrom(await enter({ key: KEY, dongY: true }));
    const out = (await import("@/app/api/auth/dang-xuat/route")).POST(req("/api/auth/dang-xuat", { method: "POST", cookie }));
    expect(out.headers.getSetCookie().filter((c) => /^dvhk_(phien|dn)=;/.test(c))).toHaveLength(2);
    const blocked = await chat(cookie);
    expect(blocked.status).toBe(401);
    expect(blocked.headers.getSetCookie().some((c) => c.startsWith("dvhk_phien=;"))).toBe(true);
  });

  it("gọi chéo trang bị chặn, xin phiên dồn dập bị giới hạn", async () => {
    expect((await enter({ key: KEY, dongY: true }, { headers: { Origin: "https://evil.example" } })).status).toBe(403);
    expect((await enter({ key: KEY, dongY: true }, { headers: { Origin: BASE } })).status).toBe(200);
    vi.stubEnv("RATE_LIMIT_ENABLED", "true");
    const codes: number[] = [];
    for (let i = 0; i < 35; i++) codes.push((await enter({ key: KEY, dongY: true })).status);
    expect(codes.slice(0, 30).every((c) => c === 200)).toBe(true);
    expect(codes.slice(30).every((c) => c === 429)).toBe(true);
  });
});

describe("tài khoản trong trình duyệt", () => {
  let data: Map<string, string>;
  let cookie: string;
  let sent: string[];
  let serverUp: boolean;
  let blocked: boolean;

  beforeEach(() => {
    vi.resetModules();
    data = new Map();
    cookie = "";
    sent = [];
    serverUp = true;
    blocked = false;
    const localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (blocked) throw new Error("QuotaExceededError");
        data.set(k, v);
      },
    };
    vi.stubGlobal("window", { localStorage });
    vi.stubGlobal("document", {
      documentElement: { dataset: {} },
      get cookie() {
        return cookie;
      },
    });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (!serverUp) throw new TypeError("fetch failed");
      sent.push(`${url} ${String(init?.body ?? "")}`);
      if (url.endsWith("/vao")) cookie = `dvhk_dn=${(JSON.parse(String(init!.body)) as { key: string }).key}`;
      else cookie = "";
      return Response.json({ ok: true });
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const load = () => import("@/lib/client/account");

  it("tạo, đăng xuất, đăng nhập lại đúng tài khoản; tên không phân biệt hoa thường, khoảng trắng, kiểu gõ dấu", async () => {
    const a = await load();
    expect(await a.createAccount("  Đào  Sơn ", "mật khẩu 1")).toBe("ok");
    const key = a.accountKey();
    expect(key).toMatch(/^[0-9a-f]{12}$/);
    await a.logout();
    expect(a.accountKey()).toBeNull();
    expect(await a.signIn("đào sơn".normalize("NFD"), "mật khẩu 1".normalize("NFD"))).toBe("ok");
    expect(a.accountKey()).toBe(key);
    expect(a.accountNames()).toEqual(["Đào Sơn"]);
  });

  it("sai mật khẩu, sai tên, trùng tên", async () => {
    const a = await load();
    await a.createAccount("Sơn", "matkhau1");
    await a.logout();
    expect(await a.signIn("Sơn", "matkhau2")).toBe("wrong-password");
    expect(await a.signIn("Tùng", "matkhau1")).toBe("no-account");
    expect(await a.createAccount("SƠN", "khac123")).toBe("name-taken");
    expect(a.accountKey()).toBeNull();
  });

  it("tên và mật khẩu không gửi lên máy chủ, không nằm ở dạng đọc được trong trình duyệt; mỗi tài khoản một muối", async () => {
    const a = await load();
    await a.createAccount("Tên Riêng", "bí-mật-9");
    await a.createAccount("Người Hai", "bí-mật-9");
    expect(sent.join(" ")).not.toMatch(/Tên Riêng|bí-mật-9/);
    const saved = [...data.values()].join(" ");
    expect(saved).not.toContain("bí-mật-9");
    const [one, two] = JSON.parse(saved) as { hash: string }[];
    expect(one.hash).not.toBe(two.hash);
  });

  it("máy chủ không trả lời hoặc trình duyệt chặn lưu: không để lại tài khoản dở dang", async () => {
    const a = await load();
    serverUp = false;
    expect(await a.createAccount("Sơn", "matkhau1")).toBe("network");
    expect(a.accountNames()).toEqual([]);
    serverUp = true;
    blocked = true;
    expect(await a.createAccount("Sơn", "matkhau1")).toBe("storage-blocked");
    expect(a.accountKey()).toBeNull();
    blocked = false;
    expect(await a.createAccount("Sơn", "matkhau1")).toBe("ok");
    a.removeAccount(a.accountKey()!);
    expect(a.accountNames()).toEqual([]);
  });
});
