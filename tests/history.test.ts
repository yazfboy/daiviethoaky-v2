import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answered, applyScreen, mergeServer, sendable, type LocalConversation } from "@/lib/client/historyStore";
import { readFeedback } from "@/lib/feedbackProtocol";
import { readPutBody, type Conversation, type HistoryMessage } from "@/lib/historyProtocol";
import { __resetAuthCacheForTest, startSession } from "@/lib/server/auth";
import { __setStoreForTest, type Store } from "@/lib/server/db";
import { createMemoryStore } from "@/lib/server/db/memoryStore";
import { createPgStore } from "@/lib/server/db/pgStore";
import { feedbackMail } from "@/lib/server/mail";
import { formatDirectorLog } from "@/lib/server/director";
import { logEmail } from "@/lib/server/requestGuard";
import { limiter } from "@/lib/server/rateLimit";
import { cookieFrom } from "@/lib/server/sessionToken";

const BASE = "http://localhost:3001";
const u = (id: string, text = `hỏi ${id}`): HistoryMessage => ({ id, role: "user", text });
const m = (id: string, text = `đáp ${id}`): HistoryMessage => ({ id, role: "model", text });
const saBan = { kind: "sa-ban" as const, battle: "bach-dang-1288", stage: "" };

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "khoa-thu-nghiem-dai-it-nhat-32-ky-tu-0123456789");
  vi.stubEnv("RENDER", "");
  vi.stubEnv("APP_URL", BASE);
  vi.stubEnv("RATE_LIMIT_ENABLED", "false");
  vi.stubEnv("MAIL_GOOGLE_REFRESH_TOKEN", "");
  vi.stubEnv("FEEDBACK_TO", "");
  __resetAuthCacheForTest();
  limiter.reset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  __setStoreForTest(undefined);
});

// Kho Postgres chỉ chạy khi có TEST_DATABASE_URL (một CSDL thử đã chạy db/schema.sql); không thì chỉ chạy kho bộ nhớ.
const pgUrl = process.env.TEST_DATABASE_URL;
const pg = pgUrl ? createPgStore(pgUrl) : null;
const stores: [string, () => Store][] = [["bộ nhớ", createMemoryStore], ...(pg ? [["Postgres", () => pg] as [string, () => Store]] : [])];

describe.each(stores)("kho lịch sử: %s", (_name, make) => {
  const made: [Store, string][] = [];
  afterAll(async () => {
    for (const [s, id] of made) await s.deleteUser(id);
  });
  async function setup() {
    const store = make();
    const person = async () => {
      const { user } = await store.createUser({ googleSub: randomUUID(), email: "a@gmail.com", name: "A", picture: null, consentVersion: 1 });
      made.push([store, user.id]);
      return user.id;
    };
    return { store, a: await person(), b: await person() };
  }

  it("lưu, đọc lại đúng thứ tự; gửi lại không nhân đôi; minh họa gắn muộn cập nhật vào lượt cũ", async () => {
    const { store, a } = await setup();
    const id = randomUUID();
    const first = { characterId: "tran-hung-dao" as const, at: 1_000, messages: [u("q1", "Kể trận Bạch Đằng"), m("a1")] };
    expect(await store.saveMessages(a, id, first)).toBe("ok");
    expect(await store.saveMessages(a, id, first)).toBe("ok");
    expect(await store.saveMessages(a, id, { ...first, at: 5_000, messages: [u("q2"), m("a2")] })).toBe("ok");
    const image = [{ kind: "image" as const, id: "anh-1" }];
    expect(await store.saveMessages(a, id, { ...first, at: 9_000, messages: [{ ...m("a1"), media: image }] })).toBe("ok");
    const c = (await store.getConversation(a, id)) as Conversation;
    expect(c.messages.map((x) => x.id)).toEqual(["q1", "a1", "q2", "a2"]);
    expect(c.messages[1].media).toEqual(image);
    expect(c.messages[3].media).toBeUndefined();
    expect(c.title).toBe("Kể trận Bạch Đằng");
    expect(c.updatedAt).toBe(5_000); // gắn minh họa không phải lượt chat mới
    expect(await store.listConversations(a)).toEqual([{ id, characterId: "tran-hung-dao", title: "Kể trận Bạch Đằng", updatedAt: 5_000, turns: 2 }]);
  });

  it("nhiều cuộc mỗi nhân vật: mới nhất trên cùng, cuộc gần nhất theo từng người", async () => {
    const { store, a } = await setup();
    const [x, y, z] = [randomUUID(), randomUUID(), randomUUID()];
    await store.saveMessages(a, x, { characterId: "quang-trung", at: 1_000, messages: [u("1"), m("2")] });
    await store.saveMessages(a, y, { characterId: "quang-trung", at: 3_000, messages: [u("1"), m("2")] });
    await store.saveMessages(a, z, { characterId: "ngo-quyen", at: 2_000, messages: [u("1"), m("2")] });
    expect((await store.listConversations(a)).map((c) => c.id)).toEqual([y, z, x]);
    expect((await store.latestConversation(a, "quang-trung"))?.id).toBe(y);
    expect(await store.latestConversation(a, "nguyen-trai")).toBeNull();
  });

  it("người khác không đọc, sửa, xóa được", async () => {
    const { store, a, b } = await setup();
    const id = randomUUID();
    await store.saveMessages(a, id, { characterId: "quang-trung", at: 1, messages: [u("1"), m("2")] });
    expect(await store.getConversation(b, id)).toBeNull();
    expect(await store.saveMessages(b, id, { characterId: "quang-trung", at: 2, messages: [u("x"), m("2", "bị sửa")] })).toBe("not-found");
    expect(await store.deleteConversation(b, id)).toBe(false);
    expect(((await store.getConversation(a, id)) as Conversation).messages).toEqual([u("1"), m("2")]);
  });

  it("cuộc đã xóa không sống lại khi máy khác gửi lượt mới", async () => {
    const { store, a } = await setup();
    const id = randomUUID();
    await store.saveMessages(a, id, { characterId: "quang-trung", at: 1, messages: [u("1"), m("2")] });
    expect(await store.deleteConversation(a, id)).toBe(true);
    expect(await store.saveMessages(a, id, { characterId: "quang-trung", at: 2, messages: [u("3"), m("4")] })).toBe("gone");
    expect(await store.getConversation(a, id)).toBe("gone");
    expect(await store.listConversations(a)).toEqual([]);
  });

  it("xóa tài khoản xóa sạch lịch sử, góp ý; ghi muộn sau đó không lọt vào", async () => {
    const { store, a } = await setup();
    const id = randomUUID();
    await store.saveMessages(a, id, { characterId: "quang-trung", at: 1, messages: [u("1"), m("2")] });
    await store.addFeedback({ userId: a, kind: "chung", body: "x", characterId: null, question: null, reply: null });
    await store.deleteUser(a);
    expect(await store.listConversations(a)).toEqual([]);
    expect(await store.getConversation(a, id)).toBeNull();
  });
});

describe("ghép lịch sử ở trình duyệt", () => {
  const local = (over: Partial<LocalConversation>): LocalConversation => ({
    id: "c",
    characterId: "quang-trung",
    updatedAt: 10,
    messages: [],
    pending: [],
    synced: true,
    ...over,
  });

  it("câu hỏi chưa được đáp chỉ nằm ở máy, không gửi lên", () => {
    const c = applyScreen(null, "c", "quang-trung", [u("1"), m("2"), u("3")], 5);
    expect(answered(c.messages).map((x) => x.id)).toEqual(["1", "2"]);
    expect(sendable(c).map((x) => x.id)).toEqual(["1", "2"]);
  });

  it("chỉ lượt mới hoặc vừa gắn minh họa mới vào hàng chờ; gắn minh họa không đổi lần chat cuối", () => {
    const saved = local({ messages: [u("1"), m("2")] });
    const media = [{ kind: "image" as const, id: "anh" }];
    const c = applyScreen(saved, "c", "quang-trung", [u("1"), { ...m("2"), media }], 99);
    expect(c.pending).toEqual(["2"]);
    expect(c.updatedAt).toBe(10);
    expect(applyScreen(saved, "c", "quang-trung", [u("1"), m("2"), u("3"), m("4")], 99)).toMatchObject({ pending: ["3", "4"], updatedAt: 99 });
  });

  it("lượt thẻ khác vừa thêm không bị ghi đè; câu hỏi đã bỏ thì bỏ theo", () => {
    const saved = local({ messages: [u("1"), m("2"), u("5"), m("6")], pending: ["5", "6"] });
    const c = applyScreen(saved, "c", "quang-trung", [u("1"), m("2"), u("7"), m("8")], 99);
    expect(c.messages.map((x) => x.id)).toEqual(["1", "2", "5", "6", "7", "8"]);
    expect(applyScreen(local({ messages: [u("1")], pending: ["1"] }), "c", "quang-trung", [u("2")], 99)).toMatchObject({ messages: [u("2")], pending: ["2"] });
  });

  it("ghép với máy chủ: có lượt của máy khác, giữ lượt chờ của máy này", () => {
    const server: Conversation = { id: "c", characterId: "quang-trung", title: "", updatedAt: 50, messages: [u("1"), m("2"), u("b1"), m("b2")] };
    const c = mergeServer(server, local({ messages: [u("1"), m("2"), u("3"), m("4")], pending: ["3", "4"] }));
    expect(c.messages.map((x) => x.id)).toEqual(["1", "2", "b1", "b2", "3", "4"]);
    expect(c.pending).toEqual(["3", "4"]);
    expect(mergeServer(server, null).messages).toEqual(server.messages);
  });

  it("minh họa máy chủ trả với thứ tự khóa khác không bị coi là đã đổi", () => {
    const own = [{ kind: "sa-ban" as const, battle: "bach-dang-1288" as const, stage: "lui-quan" }];
    const fromPg = [{ battle: "bach-dang-1288" as const, kind: "sa-ban" as const, stage: "lui-quan" }];
    const server: Conversation = { id: "c", characterId: "tran-hung-dao", title: "", updatedAt: 50, messages: [u("1"), { ...m("2"), media: fromPg }] };
    const merged = mergeServer(server, null);
    expect(merged.messages[1].media).toEqual(own);
    expect(applyScreen(merged, "c", "tran-hung-dao", [u("1"), { ...m("2"), media: own }], 99).pending).toEqual([]);
  });
});

describe("API lịch sử và góp ý", () => {
  async function person(store: Store, email: string): Promise<string> {
    const { user } = await store.createUser({ googleSub: randomUUID(), email, name: "A", picture: null, consentVersion: 1 });
    const set = await startSession(store, user.id, new Request(BASE));
    return set.map((c) => c.split(";")[0]).join("; ");
  }
  const req = (path: string, init: RequestInit & { cookie?: string } = {}) =>
    new Request(`${BASE}${path}`, { ...init, headers: { ...(init.headers as Record<string, string>), ...(init.cookie ? { cookie: init.cookie } : {}) } });
  const one = () => import("@/app/api/lich-su/[id]/route");
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

  it("không có phiên → 401 ở mọi API lịch sử", async () => {
    __setStoreForTest(createMemoryStore());
    const id = randomUUID();
    const r = await one();
    expect((await r.GET(req("/x"), ctx(id))).status).toBe(401);
    expect((await r.PUT(req("/x", { method: "PUT", body: "{}" }), ctx(id))).status).toBe(401);
    expect((await r.DELETE(req("/x", { method: "DELETE" }), ctx(id))).status).toBe(401);
    expect((await (await import("@/app/api/lich-su/route")).GET(req("/x"))).status).toBe(401);
    expect((await (await import("@/app/api/lich-su/moi-nhat/route")).GET(req("/x?nhan-vat=quang-trung"))).status).toBe(401);
  });

  it("tài khoản A dùng mã cuộc của B → 404, không lộ nội dung; B vẫn còn nguyên", async () => {
    const store = createMemoryStore();
    __setStoreForTest(store);
    const [a, b] = [await person(store, "a@gmail.com"), await person(store, "b@gmail.com")];
    const id = randomUUID();
    const r = await one();
    const put = (cookie: string, text: string) =>
      r.PUT(req("/x", { method: "PUT", cookie, body: JSON.stringify({ characterId: "quang-trung", messages: [u("1", text), m("2")] }) }), ctx(id));
    expect((await put(b, "bí mật của B")).status).toBe(200);
    const read = await r.GET(req("/x", { cookie: a }), ctx(id));
    expect(read.status).toBe(404);
    expect(await read.text()).not.toContain("bí mật");
    expect((await put(a, "sửa")).status).toBe(404);
    expect((await r.DELETE(req("/x", { method: "DELETE", cookie: a }), ctx(id))).status).toBe(404);
    expect(await (await r.GET(req("/x", { cookie: b }), ctx(id))).text()).toContain("bí mật của B");
  });

  it("CSDL lỗi → 503, vẫn giữ cookie phiên", async () => {
    const store = createMemoryStore();
    __setStoreForTest(store);
    const a = await person(store, "a@gmail.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    __setStoreForTest({ ...store, sessionAlive: () => Promise.reject(new Error("CSDL chết")) });
    const res = await (await import("@/app/api/lich-su/route")).GET(req("/x", { cookie: a }));
    expect(res.status).toBe(503);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("thân gửi lên sai kiểu bị từ chối; minh họa lạ bị bỏ", () => {
    expect(readPutBody({ characterId: "quang-trung", messages: [] })).toBeNull();
    expect(readPutBody({ characterId: "khong-co", messages: [u("1")] })).toBeNull();
    expect(readPutBody({ characterId: "quang-trung", messages: [{ ...u("1"), id: "a b" }] })).toBeNull();
    const ok = readPutBody({ characterId: "quang-trung", at: 9e15, messages: [{ ...m("1"), media: [saBan, { kind: "la" }] }] }, 1_000)!;
    expect(ok.at).toBe(1_000);
    expect(ok.messages[0].media).toBeUndefined();
  });

  it("góp ý: trống → 400, khách gửi góp ý chung được, báo sai sử cần đăng nhập, gửi dồn → 429", async () => {
    vi.stubEnv("RATE_LIMIT_ENABLED", "true");
    const store = createMemoryStore();
    __setStoreForTest(store);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { POST } = await import("@/app/api/gop-y/route");
    const send = (body: unknown, cookie?: string) => POST(req("/api/gop-y", { method: "POST", body: JSON.stringify(body), cookie }));
    expect((await send({ kind: "chung", body: "   " })).status).toBe(400);
    expect((await send({ kind: "chung", body: "Hay lắm" })).status).toBe(200);
    const report = { kind: "sai-su", body: "Sai năm", characterId: "quang-trung", question: "?", reply: "Năm 1790" };
    expect((await send(report)).status).toBe(401);
    const a = await person(store, "a@gmail.com");
    const codes: number[] = [];
    for (let i = 0; i < 20; i++) codes.push((await send(report, a)).status);
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes.slice(5).every((c) => c === 429)).toBe(true);
  });

  it("góp ý: chưa lưu được mà mail cũng không gửi được → 503, không cảm ơn suông", async () => {
    __setStoreForTest({ ...createMemoryStore(), addFeedback: () => Promise.reject(new Error("CSDL chết")) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { POST } = await import("@/app/api/gop-y/route");
    expect((await POST(req("/x", { method: "POST", body: JSON.stringify({ kind: "chung", body: "x" }) }))).status).toBe(503);
  });

  it("mail góp ý có nội dung, nhân vật, lời đáp bị báo và thời điểm", () => {
    const f = readFeedback({ kind: "sai-su", body: "Sai năm", characterId: "quang-trung", question: "Năm nào?", reply: "Năm 1790" })!;
    const mail = feedbackMail("nhom@gmail.com", f, new Date("2026-12-24T03:04:05Z"), "a@gmail.com");
    for (const part of ["Sai năm", "Quang Trung", "Năm 1790", "Năm nào?", "10:04:05"]) expect(mail.text).toContain(part);
    expect(mail.replyTo).toBe("a@gmail.com");
  });

  it("tắt LOG_USER_TEXT: log không có câu hỏi, lý do thuật lại câu hỏi hay email", () => {
    const outcome = { shot: { kind: "none" }, reason: "Người dùng hỏi về chuyện riêng của mình", ms: 1, attempts: 1, source: "ai" };
    const line = () => formatDirectorLog("quang-trung", [{ role: "user", text: "chuyện riêng" }], outcome as unknown as Parameters<typeof formatDirectorLog>[2]);
    vi.stubEnv("LOG_USER_TEXT", "false");
    expect(line()).not.toContain("riêng");
    expect(logEmail("a@gmail.com")).toBe("(ẩn)");
    vi.stubEnv("LOG_USER_TEXT", "true");
    expect(line()).toContain("chuyện riêng của mình");
  });

  it("cookie báo hiệu khác nhau giữa hai tài khoản và không chứa mã tài khoản", async () => {
    const store = createMemoryStore();
    const [a, b] = [await person(store, "a@gmail.com"), await person(store, "b@gmail.com")];
    const hint = (c: string) => cookieFrom(c, "dvhk_dn");
    expect(hint(a)).toMatch(/^[0-9a-f]{12}$/);
    expect(hint(a)).not.toBe(hint(b));
    expect(cookieFrom(a, "dvhk_phien")).not.toContain(hint(a)!);
  });
});
