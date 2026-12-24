import type { CharacterId } from "@/lib/characters";
import type { StoredMessage } from "@/lib/client/chatStorage";

// Kiểu dữ liệu lịch sử trò chuyện (Phase 12). Lịch sử chỉ nằm trong trình duyệt, xem client/historyStore.ts.

export interface Conversation {
  id: string;
  characterId: CharacterId;
  /** Lần chat cuối (mili giây). */
  updatedAt: number;
  messages: StoredMessage[];
}

const ID_RE = /^[0-9A-Za-z-]{8,64}$/;
export const isConversationId = (x: unknown): x is string => typeof x === "string" && ID_RE.test(x);

/** Phần đã có lời đáp: bỏ các câu hỏi cuối chưa được đáp. */
export function answered(messages: StoredMessage[]): StoredMessage[] {
  let end = messages.length;
  while (end > 0 && messages[end - 1].role === "user") end--;
  return messages.slice(0, end);
}

/** Tên cuộc trong danh sách: câu hỏi đầu. */
export function titleOf(messages: StoredMessage[]): string {
  const q = messages.find((m) => m.role === "user")?.text ?? "";
  return q.replace(/\s+/g, " ").trim().slice(0, 140);
}

/**
 * Ghi trạng thái mới của màn chat vào bản đã lưu. Lượt đã có lời đáp mà màn chat này không biết (thẻ khác vừa thêm) thì
 * giữ lại; câu hỏi chưa đáp mà màn chat đã bỏ thì bỏ theo. Gắn minh họa vào lượt cũ không tính là lần chat mới.
 */
export function applyScreen(prev: Conversation | null, id: string, characterId: CharacterId, messages: StoredMessage[], now: number): Conversation {
  if (!prev) return { id, characterId, updatedAt: now, messages };
  const incoming = new Map(messages.map((m) => [m.id, m]));
  const known = new Set(prev.messages.map((m) => m.id));
  const keepOld = new Set(answered(prev.messages).map((m) => m.id));
  const added = messages.filter((m) => !known.has(m.id));
  return {
    ...prev,
    messages: [...prev.messages.filter((m) => incoming.has(m.id) || keepOld.has(m.id)).map((m) => incoming.get(m.id) ?? m), ...added],
    updatedAt: added.length > 0 ? now : prev.updatedAt,
  };
}
