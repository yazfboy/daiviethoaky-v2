import type { ChatRole } from "@/lib/chatProtocol";
import { sanitizeMedia } from "@/lib/media/refs";
import type { MediaRef } from "@/lib/media/types";

// Lịch sử cũ (trước Phase 12) trong localStorage của trình duyệt, mỗi nhân vật một mạch, không gắn tài khoản nào.
// Phase 12: mỗi nhân vật nhiều cuộc, tách theo tài khoản (historyStore.ts). Khóa cũ này chỉ còn được đọc để chuyển sang kiểu
// mới, chuyển xong thì xóa.
// Phase 3 thêm trường tùy chọn `media` (minh họa của lượt đáp). Lịch sử cũ không có trường này vẫn đọc được
// nên giữ nguyên khóa v1. Phase 4 thêm `{ kind: "video", ... }`. Phase 5 thêm `{ kind: "painting", id, caption }`
// (chỉ lưu mã + chú thích, KHÔNG lưu dữ liệu ảnh base64 vào localStorage). Phase 8 thêm `{ kind: "sa-ban", battle, stage }`.

export interface StoredMessage {
  id: string;
  role: ChatRole;
  text: string;
  /** Minh họa của lượt đáp (chỉ lượt "model"). */
  media?: MediaRef[];
}

const VERSION = 1;
const keyFor = (characterId: string) => `dvhk:chat:v${VERSION}:${characterId}`;

export function loadHistory(characterId: string): StoredMessage[] {
  try {
    const raw = window.localStorage.getItem(keyFor(characterId));
    if (!raw) return [];
    const data = JSON.parse(raw) as { messages?: unknown };
    if (!Array.isArray(data?.messages)) return [];
    return data.messages
      .filter(
        (m): m is StoredMessage =>
          !!m &&
          typeof m === "object" &&
          typeof (m as StoredMessage).id === "string" &&
          ((m as StoredMessage).role === "user" || (m as StoredMessage).role === "model") &&
          typeof (m as StoredMessage).text === "string",
      )
      .map((m) => {
        const media = m.role === "model" ? sanitizeMedia(m.media) : undefined;
        return media ? { id: m.id, role: m.role, text: m.text, media } : { id: m.id, role: m.role, text: m.text };
      });
  } catch {
    return [];
  }
}

/** Lần lưu cuối của bản cũ (mili giây); không rõ thì 0. */
export function oldHistorySavedAt(characterId: string): number {
  try {
    const { savedAt } = JSON.parse(window.localStorage.getItem(keyFor(characterId)) ?? "{}") as { savedAt?: unknown };
    return typeof savedAt === "number" ? savedAt : 0;
  } catch {
    return 0;
  }
}

export function saveHistory(characterId: string, messages: StoredMessage[]): void {
  try {
    window.localStorage.setItem(keyFor(characterId), JSON.stringify({ messages, savedAt: Date.now() }));
  } catch {
    // hết dung lượng hoặc trình duyệt chặn lưu trữ: bỏ qua, chat vẫn chạy trong phiên
  }
}

export function clearHistory(characterId: string): void {
  try {
    window.localStorage.removeItem(keyFor(characterId));
  } catch {
    // bỏ qua
  }
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
