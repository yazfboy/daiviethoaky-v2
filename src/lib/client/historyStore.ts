import { useSyncExternalStore } from "react";
import type { CharacterId } from "@/lib/characters";
import { accountKey } from "@/lib/client/account";
import { titleOf, type Conversation, type ConversationSummary, type HistoryMessage } from "@/lib/historyProtocol";
import { sanitizeMedia } from "@/lib/media/refs";

// Lịch sử trò chuyện theo tài khoản, phía trình duyệt (Phase 12).
//
// Máy chủ là bản chính. Trình duyệt giữ một bản nhớ tạm (localStorage, tách theo tài khoản) để:
// - màn chat hiện ngay, không đợi CSDL;
// - lượt vừa chat không mất khi CSDL ngủ, chậm hay lỗi: lượt nằm trong hàng chờ (`pending`), tự gửi bù khi kết nối lại.
// Gửi lên bằng request riêng sau khi lượt đã xong, không chen vào luồng chữ. Gửi lại nhiều lần không nhân đôi vì máy chủ
// khóa theo mã lượt. Câu hỏi chưa được đáp chỉ nằm ở máy này (để bấm Gửi lại), không gửi lên.

export interface LocalConversation {
  id: string;
  characterId: CharacterId;
  updatedAt: number;
  messages: HistoryMessage[];
  /** Mã các lượt chưa được máy chủ xác nhận. */
  pending: string[];
  /** Máy chủ đã từng nhận cuộc này. */
  synced: boolean;
}

const PREFIX = "dvhk:ls:v1:";
/** Số cuộc đã lưu xong được giữ nhớ tạm; cuộc còn lượt chờ thì luôn giữ. */
const MAX_CACHED = 12;
const CHUNK = 50;
const RETRY_MS = [4_000, 10_000, 30_000, 60_000];
const REQUEST_TIMEOUT_MS = 20_000;
const SLOW_MS = 5_000;

// ---- Nơi nhớ tạm: localStorage, hết chỗ hay bị chặn thì bộ nhớ trang ----

const memory = new Map<string, string>();

function rawGet(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function rawKeys(): string[] {
  const keys = new Set(memory.keys());
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.add(k);
    }
  } catch {
    // trình duyệt chặn lưu trữ
  }
  return [...keys];
}

function rawRemove(key: string): void {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // bỏ qua
  }
}

/** Dựng lại lượt với thứ tự khóa cố định: Postgres (jsonb) trả minh họa với thứ tự khóa khác, so sánh sẽ tưởng là đã đổi. */
const clean = (m: HistoryMessage): HistoryMessage => {
  const media = m.role === "model" ? sanitizeMedia(m.media) : undefined;
  return media ? { id: m.id, role: m.role, text: m.text, media } : { id: m.id, role: m.role, text: m.text };
};

function parse(raw: string | null): LocalConversation | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as LocalConversation;
    if (typeof c?.id !== "string" || !Array.isArray(c.messages) || !Array.isArray(c.pending)) return null;
    const messages = c.messages.flatMap((m): HistoryMessage[] => {
      if (typeof m?.id !== "string" || (m.role !== "user" && m.role !== "model") || typeof m.text !== "string") return [];
      return [clean(m)];
    });
    return { ...c, messages };
  } catch {
    return null;
  }
}

let lastAccount: string | null = null;
/** Tài khoản đang dùng; phiên vừa hết (cookie bị xóa) thì vẫn là tài khoản cũ, để lượt chờ không mất. */
function account(): string | null {
  return (lastAccount = accountKey() ?? lastAccount);
}

const keyOf = (id: string) => `${PREFIX}${account()}:${id}`;

export function readLocal(id: string): LocalConversation | null {
  return parse(rawGet(keyOf(id)));
}

function localAll(): LocalConversation[] {
  const mine = `${PREFIX}${account()}:`;
  return rawKeys()
    .filter((k) => k.startsWith(mine))
    .flatMap((k) => parse(rawGet(k)) ?? [])
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function write(c: LocalConversation): void {
  const key = keyOf(c.id);
  const raw = JSON.stringify(c);
  const put = () => {
    window.localStorage.setItem(key, raw);
    memory.delete(key);
  };
  try {
    put();
  } catch {
    // Hết chỗ: bỏ bản nhớ tạm của các cuộc đã lưu xong rồi thử lại.
    for (const old of localAll()) if (old.id !== c.id && old.pending.length === 0) rawRemove(keyOf(old.id));
    try {
      put();
    } catch {
      memory.set(key, raw);
    }
  }
}

function trim(keep: string): void {
  const done = localAll().filter((c) => c.pending.length === 0 && c.id !== keep);
  for (const c of done.slice(MAX_CACHED)) rawRemove(keyOf(c.id));
}

export function removeLocal(id: string): void {
  rawRemove(keyOf(id));
}

/** Xóa mọi lịch sử nhớ tạm của tài khoản đang dùng (đăng xuất, xóa tài khoản). */
export function clearLocalHistory(): void {
  for (const c of localAll()) removeLocal(c.id);
  // Bản ghi hỏng (không đọc được) cũng xóa.
  const mine = `${PREFIX}${account()}:`;
  for (const k of rawKeys()) if (k.startsWith(mine)) rawRemove(k);
  setStatus({ state: "ok" });
}

// ---- Ghép lượt (hàm thuần, có test) ----

const same = (a: HistoryMessage, b: HistoryMessage) => a.text === b.text && JSON.stringify(a.media ?? null) === JSON.stringify(b.media ?? null);

/** Phần đã có lời đáp: bỏ các câu hỏi cuối chưa được đáp. */
export function answered(messages: HistoryMessage[]): HistoryMessage[] {
  let end = messages.length;
  while (end > 0 && messages[end - 1].role === "user") end--;
  return messages.slice(0, end);
}

/** Lượt cần gửi lên: nằm trong hàng chờ, đã có lời đáp, có chữ. */
export function sendable(c: Pick<LocalConversation, "messages" | "pending">): HistoryMessage[] {
  const waiting = new Set(c.pending);
  return answered(c.messages).filter((m) => waiting.has(m.id) && m.text.trim());
}

/**
 * Ghi trạng thái mới của màn chat vào bản nhớ tạm. Lượt đã có lời đáp mà màn chat này không biết (thẻ khác vừa thêm) thì
 * giữ lại; câu hỏi chưa đáp mà màn chat đã bỏ thì bỏ theo.
 */
export function applyScreen(prev: LocalConversation | null, id: string, characterId: CharacterId, messages: HistoryMessage[], now: number): LocalConversation {
  if (!prev) return { id, characterId, updatedAt: now, messages, pending: messages.map((m) => m.id), synced: false };
  const incoming = new Map(messages.map((m) => [m.id, m]));
  const known = new Map(prev.messages.map((m) => [m.id, m]));
  const keepOld = new Set(answered(prev.messages).map((m) => m.id));
  const merged = [
    ...prev.messages.filter((m) => incoming.has(m.id) || keepOld.has(m.id)).map((m) => incoming.get(m.id) ?? m),
    ...messages.filter((m) => !known.has(m.id)),
  ];
  const pending = new Set(prev.pending);
  let added = false;
  for (const m of messages) {
    const old = known.get(m.id);
    if (!old) added = true;
    if (!old || !same(old, m)) pending.add(m.id);
  }
  const ids = new Set(merged.map((m) => m.id));
  return { ...prev, messages: merged, pending: [...pending].filter((x) => ids.has(x)), updatedAt: added ? now : prev.updatedAt };
}

/** Ghép bản của máy chủ với lượt máy này chưa gửi xong: theo thứ tự của máy chủ, lượt chờ nối vào cuối. */
export function mergeServer(server: Conversation, local: LocalConversation | null): LocalConversation {
  const waiting = new Set(local?.pending ?? []);
  const mine = new Map((local?.messages ?? []).map((m) => [m.id, m]));
  const onServer = new Set(server.messages.map((m) => m.id));
  const messages = [
    ...server.messages.map(clean).map((m) => (waiting.has(m.id) ? (mine.get(m.id) ?? m) : m)),
    ...(local?.messages ?? []).filter((m) => !onServer.has(m.id) && waiting.has(m.id)),
  ];
  const ids = new Set(messages.map((m) => m.id));
  return {
    id: server.id,
    characterId: server.characterId,
    updatedAt: Math.max(server.updatedAt, waiting.size > 0 ? (local?.updatedAt ?? 0) : 0),
    messages,
    pending: [...waiting].filter((x) => ids.has(x)),
    synced: true,
  };
}

// ---- Trạng thái lưu, cho dòng báo ở màn chat ----

/** ok: không có gì cần báo; retry: chưa lưu được, đang tự thử lại; full: tài khoản đã đủ số lượt tối đa. */
export type SyncState = { state: "ok" } | { state: "retry" } | { state: "full" };
let status: SyncState = { state: "ok" };
const OK: SyncState = { state: "ok" };
const listeners = new Set<() => void>();
function setStatus(s: SyncState): void {
  if (s.state === status.state) return;
  status = s;
  for (const fn of listeners) fn();
}
export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => status,
    () => OK,
  );
}

/** Các cuộc máy chủ báo đã xóa (ở máy khác): không lưu gì thêm vào đó. */
const gone = new Set<string>();
const goneListeners = new Set<(id: string) => void>();
export function onConversationGone(fn: (id: string) => void): () => void {
  goneListeners.add(fn);
  return () => goneListeners.delete(fn);
}
function markGone(id: string): void {
  gone.add(id);
  removeLocal(id);
  for (const fn of goneListeners) fn(id);
}

/** Số lượt chưa lên máy chủ của tài khoản đang dùng. */
export function unsavedCount(): number {
  return localAll().reduce((n, c) => n + sendable(c).length, 0);
}

// ---- Gọi máy chủ ----

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(path, { cache: "no-store", ...init, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}

export type PutResult = { ok: true } | { ok: false; reason: "gone" | "full" | "auth" | "rejected" | "retry"; retryAfterSec?: number };

/** Gửi một lô lượt (tối đa CHUNK mỗi request) lên một cuộc. */
export async function putMessages(id: string, characterId: string, at: number, messages: HistoryMessage[]): Promise<PutResult> {
  for (let i = 0; i < messages.length; i += CHUNK) {
    let res: Response;
    try {
      res = await call(`/api/lich-su/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId, at, messages: messages.slice(i, i + CHUNK) }),
      });
    } catch {
      return { ok: false, reason: "retry" };
    }
    if (res.ok) continue;
    if (res.status === 401) return { ok: false, reason: "auth" };
    if (res.status === 410 || res.status === 404) return { ok: false, reason: "gone" };
    if (res.status === 409) return { ok: false, reason: "full" };
    if (res.status === 400 || res.status === 413) return { ok: false, reason: "rejected" };
    return { ok: false, reason: "retry", retryAfterSec: Number(res.headers.get("Retry-After")) || undefined };
  }
  return { ok: true };
}

let flushing: Promise<void> | null = null;
let again = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let attempt = 0;

async function flushOnce(): Promise<void> {
  const slow = setTimeout(() => setStatus({ state: "retry" }), SLOW_MS);
  try {
    for (const c of localAll()) {
      const batch = sendable(c);
      if (batch.length === 0) continue;
      const r = await putMessages(c.id, c.characterId, c.updatedAt, batch);
      if (r.ok || r.reason === "rejected") {
        if (!r.ok) console.error("[lich-su] Máy chủ từ chối một số lượt, giữ lại ở máy này.");
        // Đọc lại: trong lúc gửi có thể đã thêm lượt mới hoặc gắn thêm minh họa.
        const now = readLocal(c.id);
        if (now) {
          const sent = new Map(batch.map((m) => [m.id, m]));
          const cur = new Map(now.messages.map((m) => [m.id, m]));
          const pending = now.pending.filter((x) => !(sent.has(x) && cur.has(x) && same(sent.get(x)!, cur.get(x)!)));
          write({ ...now, pending, synced: now.synced || r.ok });
        }
        continue;
      }
      if (r.reason === "gone") {
        markGone(c.id);
        continue;
      }
      if (r.reason === "auth") return; // phiên đã hết: lượt chờ giữ lại, đăng nhập lại thì gửi tiếp
      if (r.reason === "full") {
        setStatus({ state: "full" });
        return;
      }
      const wait = r.retryAfterSec ? r.retryAfterSec * 1000 : RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)];
      setStatus({ state: "retry" });
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => void flush(), wait);
      return;
    }
    attempt = 0;
    setStatus({ state: "ok" });
  } finally {
    clearTimeout(slow);
  }
}

/** Gửi mọi lượt đang chờ. Đang gửi dở thì gửi thêm một vòng nữa sau khi xong. */
export function flush(): Promise<void> {
  if (!account()) return Promise.resolve();
  if (flushing) {
    again = true;
    return flushing;
  }
  clearTimeout(retryTimer);
  flushing = flushOnce().finally(() => {
    flushing = null;
    if (again) {
      again = false;
      void flush();
    }
  });
  return flushing;
}

let started = false;
/** Bật tự gửi bù: lúc mở trang, khi có mạng lại, khi quay lại thẻ. Gọi nhiều lần không sao. */
export function startSync(): void {
  if (started || typeof window === "undefined" || !account()) return;
  started = true;
  // Bản nhớ tạm đã lưu xong của tài khoản khác dùng chung máy: xóa. Còn lượt chờ thì giữ cho chủ của nó.
  const mine = `${PREFIX}${account()}:`;
  for (const k of rawKeys()) if (!k.startsWith(mine) && (parse(rawGet(k))?.pending.length ?? 0) === 0) rawRemove(k);
  const kick = () => {
    if (unsavedCount() > 0) void flush();
  };
  window.addEventListener("online", kick);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") kick();
  });
  kick();
}

/** Màn chat vừa có lượt mới hoặc minh họa mới: nhớ ở máy ngay, rồi gửi lên. */
export function saveConversation(id: string, characterId: CharacterId, messages: HistoryMessage[]): void {
  if (gone.has(id) || !account()) return;
  const prev = readLocal(id);
  const next = applyScreen(prev, id, characterId, messages, Date.now());
  write(next);
  if (sendable(next).length > 0) {
    trim(id);
    void flush();
  }
}

export type LoadResult = { kind: "ok"; conversation: LocalConversation } | { kind: "none" | "gone" | "auth" | "error" };

async function load(path: string): Promise<LoadResult> {
  try {
    const res = await call(path);
    if (res.status === 401) return { kind: "auth" };
    if (res.status === 404) return { kind: "none" };
    if (res.status === 410) return { kind: "gone" };
    if (!res.ok) return { kind: "error" };
    const { conversation } = (await res.json()) as { conversation: Conversation | null };
    if (!conversation) return { kind: "none" };
    const merged = mergeServer(conversation, readLocal(conversation.id));
    write(merged);
    trim(merged.id);
    return { kind: "ok", conversation: merged };
  } catch {
    return { kind: "error" };
  }
}

export async function loadConversation(id: string): Promise<LoadResult> {
  const r = await load(`/api/lich-su/${id}`);
  if (r.kind === "gone") markGone(id);
  return r;
}

export const loadLatest = (characterId: string): Promise<LoadResult> => load(`/api/lich-su/moi-nhat?nhan-vat=${characterId}`);

/** Cuộc gần nhất với nhân vật trong bản nhớ tạm (đã có ít nhất một lời đáp). */
export function latestLocal(characterId: string): LocalConversation | null {
  return localAll().find((c) => c.characterId === characterId && answered(c.messages).length > 0) ?? null;
}

export interface HistoryItem extends ConversationSummary {
  /** Còn lượt chưa lên máy chủ. */
  unsaved: boolean;
}

function localItem(c: LocalConversation): HistoryItem {
  return {
    id: c.id,
    characterId: c.characterId,
    title: titleOf(c.messages),
    updatedAt: c.updatedAt,
    turns: answered(c.messages).filter((m) => m.role === "user").length,
    unsaved: sendable(c).length > 0,
  };
}

/** Danh sách cho trang Lịch sử: của máy chủ, cộng cuộc còn lượt chờ ở máy này. Máy chủ lỗi thì chỉ có bản ở máy. */
export async function listHistory(): Promise<{ items: HistoryItem[]; source: "server" | "local" | "auth" }> {
  const local = localAll()
    .filter((c) => answered(c.messages).length > 0)
    .map(localItem);
  try {
    const res = await call("/api/lich-su");
    if (res.status === 401) return { items: [], source: "auth" };
    if (!res.ok) return { items: local, source: "local" };
    const { conversations } = (await res.json()) as { conversations: ConversationSummary[] };
    const waiting = new Map(local.filter((c) => c.unsaved).map((c) => [c.id, c]));
    const items = conversations.map((c): HistoryItem => {
      const mine = waiting.get(c.id);
      waiting.delete(c.id);
      return mine ? { ...c, updatedAt: Math.max(c.updatedAt, mine.updatedAt), turns: Math.max(c.turns, mine.turns), unsaved: true } : { ...c, unsaved: false };
    });
    return { items: [...items, ...waiting.values()].sort((a, b) => b.updatedAt - a.updatedAt), source: "server" };
  } catch {
    return { items: local, source: "local" };
  }
}

/** Xóa một cuộc ở máy chủ rồi ở máy này. */
export async function deleteConversation(id: string): Promise<"ok" | "auth" | "error"> {
  try {
    const res = await call(`/api/lich-su/${id}`, { method: "DELETE" });
    if (res.status === 401) return "auth";
    if (!res.ok && res.status !== 404) return "error";
  } catch {
    return "error";
  }
  markGone(id);
  if (status.state === "full") void flush();
  return "ok";
}
