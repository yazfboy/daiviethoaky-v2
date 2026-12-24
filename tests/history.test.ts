import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredMessage } from "@/lib/client/chatStorage";
import { feedbackMail } from "@/lib/feedback";
import { answered, applyScreen, type Conversation } from "@/lib/history";
import { formatDirectorLog } from "@/lib/server/director";

const u = (id: string, text = `hỏi ${id}`): StoredMessage => ({ id, role: "user", text });
const m = (id: string, text = `đáp ${id}`): StoredMessage => ({ id, role: "model", text });

/** localStorage giả, có giới hạn dung lượng như trình duyệt thật. */
class FakeStorage {
  data = new Map<string, string>();
  max = Infinity;
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    const used = [...this.data].reduce((n, [a, b]) => n + (a === k ? 0 : a.length + b.length), 0);
    if (used + k.length + v.length > this.max) throw new Error("QuotaExceededError");
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe("lịch sử trong trình duyệt", () => {
  let storage: FakeStorage;
  let cookie: string;
  const signIn = (key: string) => (cookie = `dvhk_dn=${key}`);
  const A = "aaaaaaaaaaaa";
  const B = "bbbbbbbbbbbb";

  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
    vi.resetModules();
    storage = new FakeStorage();
    signIn(A);
    vi.stubGlobal("window", { localStorage: storage, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", {
      get cookie() {
        return cookie;
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const load = () => import("@/lib/client/historyStore");

  it("nhiều cuộc mỗi nhân vật, mới nhất trên cùng; cuộc rỗng và câu chưa được đáp không hiện trong danh sách", async () => {
    const h = await load();
    const first = h.startConversation("quang-trung");
    h.saveConversation(first.id, "quang-trung", [u("1", "Câu đầu"), m("2")]);
    vi.advanceTimersByTime(1000);
    const second = h.startConversation("quang-trung");
    h.saveConversation(second.id, "quang-trung", [u("3"), m("4"), u("5")]);
    h.startConversation("ngo-quyen");
    expect(h.listHistory().map((c) => [c.id, c.title, c.turns])).toEqual([
      [second.id, "hỏi 3", 1],
      [first.id, "Câu đầu", 1],
    ]);
    expect(h.latestConversation("quang-trung")?.id).toBe(second.id);
    expect(h.latestConversation("ngo-quyen")).toBeNull();
    expect(h.readConversation(second.id)?.messages.at(-1)?.id).toBe("5"); // câu dở vẫn còn để bấm Gửi lại
  });

  it("hai tài khoản dùng chung máy không thấy của nhau; đăng xuất rồi vào lại vẫn còn", async () => {
    const h = await load();
    const c = h.startConversation("quang-trung");
    h.saveConversation(c.id, "quang-trung", [u("1"), m("2")]);
    signIn(B);
    expect(h.listHistory()).toEqual([]);
    expect(h.readConversation(c.id)).toBeNull();
    cookie = "";
    expect(h.listHistory()).toEqual([]);
    signIn(A);
    expect(h.listHistory()).toHaveLength(1);
  });

  it("xóa một cuộc: màn chat đang mở không làm nó sống lại; xóa cả máy chỉ xóa của tài khoản này", async () => {
    const h = await load();
    signIn(B);
    h.saveConversation(h.startConversation("quang-trung").id, "quang-trung", [u("1"), m("2")]);
    signIn(A);
    const c = h.startConversation("quang-trung");
    h.saveConversation(c.id, "quang-trung", [u("1"), m("2")]);
    h.deleteConversation(c.id);
    h.saveConversation(c.id, "quang-trung", [u("1"), m("2"), u("3"), m("4")]);
    expect(h.listHistory()).toEqual([]);
    h.saveConversation(h.startConversation("ngo-quyen").id, "ngo-quyen", [u("1"), m("2")]);
    h.clearAccountHistory(A);
    expect(h.listHistory()).toEqual([]);
    signIn(B);
    expect(h.listHistory()).toHaveLength(1);
  });

  it("hết chỗ lưu: không tự xóa cuộc cũ, lượt mới vẫn đọc được trong trang", async () => {
    const h = await load();
    const old = h.startConversation("quang-trung");
    h.saveConversation(old.id, "quang-trung", [u("1"), m("2")]);
    const c = h.startConversation("quang-trung");
    storage.max = 900;
    h.saveConversation(c.id, "quang-trung", [u("3"), m("4", "x".repeat(2000))]);
    expect(h.readConversation(c.id)?.messages).toHaveLength(2);
    expect(storage.getItem(`dvhk:ls:v1:${A}:${old.id}`)).toContain("đáp 2");
  });

  it("lịch sử trước Phase 12 chuyển thành cuộc của tài khoản đầu tiên, một lần, giữ nguyên ngày", async () => {
    const h = await load();
    storage.setItem("dvhk:chat:v1:nguyen-trai", JSON.stringify({ messages: [u("cu-1"), m("cu-2")], savedAt: 5_000 }));
    h.adoptOldHistory();
    h.adoptOldHistory();
    expect(h.listHistory()).toMatchObject([{ characterId: "nguyen-trai", updatedAt: 5_000, turns: 1 }]);
    expect(storage.getItem("dvhk:chat:v1:nguyen-trai")).toBeNull();
    signIn(B);
    h.adoptOldHistory();
    expect(h.listHistory()).toEqual([]);
  });

  it("lịch sử cũ lớn, không đủ chỗ cho hai bản cùng lúc: vẫn chuyển được; quá chật thì giữ nguyên bản cũ", async () => {
    const h = await load();
    const big = JSON.stringify({ messages: [u("cu-1"), m("cu-2", "y".repeat(3000))], savedAt: 5_000 });
    storage.setItem("dvhk:chat:v1:nguyen-trai", big);
    storage.max = 4000;
    h.adoptOldHistory();
    expect(h.listHistory()).toHaveLength(1);
    expect(storage.getItem("dvhk:chat:v1:nguyen-trai")).toBeNull();

    storage.data.clear();
    storage.max = Infinity;
    storage.setItem("dvhk:chat:v1:nguyen-trai", big);
    storage.max = big.length + 30;
    h.adoptOldHistory();
    expect(storage.getItem("dvhk:chat:v1:nguyen-trai")).toContain("cu-2");
  });
});

describe("ghi trạng thái màn chat vào bản đã lưu", () => {
  const saved = (messages: StoredMessage[]): Conversation => ({ id: "c", characterId: "quang-trung", updatedAt: 10, messages });

  it("lượt thẻ khác vừa thêm không bị ghi đè; câu hỏi chưa đáp đã bỏ thì bỏ theo", () => {
    const c = applyScreen(saved([u("1"), m("2"), u("5"), m("6")]), "c", "quang-trung", [u("1"), m("2"), u("7"), m("8")], 99);
    expect(c.messages.map((x) => x.id)).toEqual(["1", "2", "5", "6", "7", "8"]);
    expect(applyScreen(saved([u("1")]), "c", "quang-trung", [u("2")], 99).messages).toEqual([u("2")]);
    expect(answered([u("1"), m("2"), u("3")]).map((x) => x.id)).toEqual(["1", "2"]);
  });

  it("gắn minh họa không đổi lần chat cuối", () => {
    const media = [{ kind: "image" as const, id: "anh" }];
    const c = applyScreen(saved([u("1"), m("2")]), "c", "quang-trung", [u("1"), { ...m("2"), media }], 99);
    expect(c.updatedAt).toBe(10);
    expect(c.messages[1].media).toEqual(media);
  });
});

describe("góp ý qua ứng dụng mail", () => {
  const params = (href: string) => new URLSearchParams(href.slice(href.indexOf("?") + 1).replace(/\+/g, "%2B"));

  it("góp ý ngắn: thư điền sẵn đủ nội dung, đúng người nhận", () => {
    const mail = feedbackMail(" Hay & đúng\nlắm? ", null);
    expect(mail.href).toMatch(/^mailto:controltrongson@gmail\.com\?/);
    expect(params(mail.href).get("body")).toBe("Hay & đúng\r\nlắm?");
    expect(mail.needsPaste).toBe(false);
  });

  it("báo sai sử có nhân vật, câu hỏi, lời đáp, thời điểm; lời đáp dài thì trích phần đầu; chỉ phải dán khi chính lời góp ý quá dài", () => {
    const about = { characterId: "quang-trung", question: "Năm nào?", reply: "Năm 1790" };
    const short = feedbackMail("Sai năm", about, new Date(2026, 11, 24, 10, 4));
    expect(params(short.href).get("subject")).toBe("[Báo sai sử] Quang Trung");
    for (const part of ["Sai năm", "Quang Trung", "Năm nào?", "Năm 1790", "2026"]) expect(params(short.href).get("body")).toContain(part);
    const long = feedbackMail("Sai năm", { ...about, reply: `Trẫm ${"ớ".repeat(3000)}` });
    expect(long.needsPaste).toBe(false);
    expect(long.href.length).toBeLessThanOrEqual(1900);
    expect(params(long.href).get("body")).toMatch(/Sai năm[\s\S]*Năm nào\?[\s\S]*Trẫm ớ{40,}… \(đã rút gọn\)$/);
    expect(long.body).toContain("ớ".repeat(3000));
    const essay = feedbackMail("ớ".repeat(1000), about);
    expect(essay.needsPaste).toBe(true);
    expect(essay.href.length).toBeLessThan(1900);
  });
});

it("tắt LOG_USER_TEXT: log đạo diễn không có câu hỏi hay lý do thuật lại câu hỏi", () => {
  const outcome = { shot: { kind: "none" }, reason: "Người dùng hỏi về chuyện riêng của mình", ms: 1, attempts: 1, source: "ai" };
  const line = () => formatDirectorLog("quang-trung", [{ role: "user", text: "chuyện riêng" }], outcome as unknown as Parameters<typeof formatDirectorLog>[2]);
  vi.stubEnv("LOG_USER_TEXT", "false");
  expect(line()).not.toContain("riêng");
  vi.stubEnv("LOG_USER_TEXT", "true");
  expect(line()).toContain("chuyện riêng của mình");
  vi.unstubAllEnvs();
});
