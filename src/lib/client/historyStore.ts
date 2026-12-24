import { useSyncExternalStore } from "react";
import { CHARACTERS, type CharacterId } from "@/lib/characters";
import { accountKey } from "@/lib/client/account";
import { clearHistory, loadHistory, newId, oldHistorySavedAt, saveHistory, type StoredMessage } from "@/lib/client/chatStorage";
import { answered, applyScreen, titleOf, type Conversation } from "@/lib/history";
import { sanitizeMedia } from "@/lib/media/refs";

// Lịch sử trò chuyện (Phase 12): chỉ nằm trong localStorage của trình duyệt đã dùng, máy chủ không lưu và không nhận.
// Mỗi nhân vật nhiều cuộc, tách theo tài khoản để hai người dùng chung máy không thấy của nhau. Đăng xuất thì lịch sử vẫn
// nằm lại ở máy, đăng nhập đúng tài khoản đó mới hiện ra. Đây là bản duy nhất nên không bao giờ tự xóa cuộc nào.

const PREFIX = "dvhk:ls:v1:";

/** Hết chỗ hoặc trình duyệt chặn lưu trữ: giữ tạm trong bộ nhớ trang, đóng trang là mất (màn chat có báo). */
const memory = new Map<string, string>();

let full = false;
const fullListeners = new Set<() => void>();
function setFull(on: boolean): void {
  if (full === on) return;
  full = on;
  for (const fn of fullListeners) fn();
}
/** Trình duyệt không còn chỗ (hoặc không cho) lưu lịch sử. */
export function useStorageFull(): boolean {
  return useSyncExternalStore(
    (fn) => {
      fullListeners.add(fn);
      return () => fullListeners.delete(fn);
    },
    () => full,
    () => false,
  );
}

const prefix = (account = accountKey()) => `${PREFIX}${account}:`;
const keyOf = (id: string) => prefix() + id;

function read(key: string): Conversation | null {
  try {
    const raw = memory.get(key) ?? window.localStorage.getItem(key);
    if (!raw) return null;
    const c = JSON.parse(raw) as Conversation;
    if (typeof c?.id !== "string" || !Array.isArray(c.messages) || !CHARACTERS.some((x) => x.id === c.characterId)) return null;
    const messages = c.messages.flatMap((m): StoredMessage[] => {
      if (typeof m?.id !== "string" || (m.role !== "user" && m.role !== "model") || typeof m.text !== "string") return [];
      const media = m.role === "model" ? sanitizeMedia(m.media) : undefined;
      return [media ? { id: m.id, role: m.role, text: m.text, media } : { id: m.id, role: m.role, text: m.text }];
    });
    return { id: c.id, characterId: c.characterId, updatedAt: Number(c.updatedAt) || 0, messages };
  } catch {
    return null;
  }
}

function write(c: Conversation): boolean {
  const key = keyOf(c.id);
  const raw = JSON.stringify(c);
  try {
    window.localStorage.setItem(key, raw);
    memory.delete(key);
    setFull(false);
    return true;
  } catch {
    memory.set(key, raw);
    setFull(true);
    return false;
  }
}

function remove(key: string): void {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // trình duyệt chặn lưu trữ
  }
}

function keys(account = accountKey()): string[] {
  const mine = prefix(account);
  const found = new Set(memory.keys());
  try {
    for (let i = 0; i < window.localStorage.length; i++) found.add(window.localStorage.key(i) ?? "");
  } catch {
    // trình duyệt chặn lưu trữ
  }
  return [...found].filter((k) => k.startsWith(mine));
}

function all(): Conversation[] {
  return keys()
    .flatMap((k) => read(k) ?? [])
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export const readConversation = (id: string): Conversation | null => read(keyOf(id));

/** Cuộc gần nhất với nhân vật (đã có ít nhất một lời đáp). */
export function latestConversation(characterId: string): Conversation | null {
  return all().find((c) => c.characterId === characterId && answered(c.messages).length > 0) ?? null;
}

/** Cuộc đã bị xóa (kể cả ở thẻ khác) trong lúc màn chat này đang mở: không ghi lại nữa. */
const gone = new Set<string>();
const goneListeners = new Set<(id: string) => void>();
export function onConversationGone(fn: (id: string) => void): () => void {
  goneListeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(prefix()) && e.newValue === null) {
      const id = e.key.slice(prefix().length);
      gone.add(id);
      fn(id);
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    goneListeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** Màn chat có lượt mới hoặc minh họa mới. */
export function saveConversation(id: string, characterId: CharacterId, messages: StoredMessage[]): void {
  if (gone.has(id) || !accountKey()) return;
  write(applyScreen(readConversation(id), id, characterId, messages, Date.now()));
}

/** Cuộc mới, chưa có lời nào: ghi lại để tải lại trang vẫn ở đúng cuộc này. Dọn các cuộc rỗng cũ. */
export function startConversation(characterId: CharacterId): Conversation {
  for (const c of all()) if (c.messages.length === 0 && Date.now() - c.updatedAt > 86400_000) remove(keyOf(c.id));
  const c: Conversation = { id: newId(), characterId, updatedAt: Date.now(), messages: [] };
  if (accountKey()) write(c);
  return c;
}

export interface HistoryItem {
  id: string;
  characterId: CharacterId;
  /** Câu hỏi đầu. */
  title: string;
  updatedAt: number;
  /** Số câu đã hỏi và được đáp. */
  turns: number;
}

/** Các cuộc của tài khoản đang đăng nhập trên máy này, mới nhất trước. */
export function listHistory(): HistoryItem[] {
  return all().flatMap((c) => {
    const done = answered(c.messages);
    if (done.length === 0) return [];
    return [{ id: c.id, characterId: c.characterId, title: titleOf(done), updatedAt: c.updatedAt, turns: done.filter((m) => m.role === "user").length }];
  });
}

export function deleteConversation(id: string): void {
  gone.add(id);
  remove(keyOf(id));
  setFull(false);
  for (const fn of goneListeners) fn(id);
}

/** Xóa mọi lịch sử của một tài khoản trên máy này. */
export function clearAccountHistory(account: string): void {
  for (const k of keys(account)) remove(k);
  setFull(false);
}

/**
 * Lịch sử từ trước Phase 12 (mỗi nhân vật một mạch, không gắn tài khoản): chuyển thành cuộc của tài khoản đăng nhập đầu
 * tiên trên máy. Mọi thứ vẫn nằm trong trình duyệt nên không cần hỏi.
 */
export function adoptOldHistory(): void {
  if (!accountKey()) return;
  for (const { id: characterId } of CHARACTERS) {
    const messages = loadHistory(characterId);
    if (messages.length === 0) continue;
    // Mã lấy theo lượt đầu, nên hai thẻ cùng chuyển một lúc cũng chỉ ra một cuộc.
    const id = `cu-${characterId}-${messages[0].id}`.replace(/[^0-9A-Za-z-]/g, "-").slice(0, 64);
    const c: Conversation = { id, characterId, updatedAt: oldHistorySavedAt(characterId) || Date.now(), messages };
    if (write(c)) {
      clearHistory(characterId);
      continue;
    }
    // Không đủ chỗ cho cả hai bản cùng lúc: bỏ bản cũ rồi ghi lại; vẫn không được thì trả bản cũ về chỗ cũ.
    clearHistory(characterId);
    if (!write(c)) {
      remove(keyOf(id));
      saveHistory(characterId, messages);
    }
  }
}
