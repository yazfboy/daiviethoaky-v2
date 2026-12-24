import { getCharacter, type CharacterId } from "@/lib/characters";
import type { ChatRole } from "@/lib/chatProtocol";
import { sanitizeMedia } from "@/lib/media/refs";
import type { MediaRef } from "@/lib/media/types";

// Lịch sử trò chuyện theo tài khoản (Phase 12): kiểu dữ liệu và luật kiểm chung cho trình duyệt và máy chủ.
//
// GET    /api/lich-su                      danh sách các cuộc, mới nhất trước
// GET    /api/lich-su/moi-nhat?nhan-vat=   cuộc gần nhất với một nhân vật, kèm lời thoại (conversation: null nếu chưa có)
// GET    /api/lich-su/<id>                 một cuộc; 404 không có (hoặc của người khác), 410 đã xóa
// PUT    /api/lich-su/<id>                 thêm / cập nhật lượt; gửi lại nhiều lần không nhân đôi (khóa theo mã lượt)
// DELETE /api/lich-su/<id>                 xóa một cuộc

export interface HistoryMessage {
  id: string;
  role: ChatRole;
  text: string;
  media?: MediaRef[];
}

export interface ConversationSummary {
  id: string;
  characterId: CharacterId;
  /** Câu hỏi đầu của cuộc. */
  title: string;
  /** Lần chat cuối (mili giây). */
  updatedAt: number;
  /** Số câu đã hỏi. */
  turns: number;
}

export interface Conversation {
  id: string;
  characterId: CharacterId;
  title: string;
  updatedAt: number;
  messages: HistoryMessage[];
}

export interface PutConversationBody {
  characterId: string;
  /** Lúc chat lượt cuối (mili giây): lượt lưu bù hay lịch sử cũ đưa lên vẫn giữ đúng thời điểm. */
  at?: number;
  messages: HistoryMessage[];
}

/** Số lượt tối đa mỗi lần gửi, độ dài mỗi lượt, tổng số lượt mỗi tài khoản (giữ gói CSDL miễn phí không bị một người làm đầy). */
export const MAX_PUT_MESSAGES = 100;
export const MAX_TEXT_CHARS = 8000;
export const MAX_USER_MESSAGES_TOTAL = 6000;
export const MAX_PUT_BYTES = 1_500_000;
export const TITLE_CHARS = 140;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isConversationId = (x: unknown): x is string => typeof x === "string" && UUID_RE.test(x);
const MESSAGE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function titleOf(messages: HistoryMessage[]): string {
  const q = messages.find((m) => m.role === "user")?.text ?? "";
  return q.replace(/\s+/g, " ").trim().slice(0, TITLE_CHARS);
}

/** Đọc một lượt; sai kiểu thì null. */
export function readMessage(raw: unknown): HistoryMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const { id, role, text, media } = raw as Record<string, unknown>;
  if (typeof id !== "string" || !MESSAGE_ID_RE.test(id)) return null;
  if ((role !== "user" && role !== "model") || typeof text !== "string") return null;
  // Postgres không nhận ký tự NUL trong chữ.
  const clean = text.replace(/\u0000/g, "").slice(0, MAX_TEXT_CHARS);
  if (!clean.trim()) return null;
  const refs = role === "model" ? sanitizeMedia(media) : undefined;
  return refs ? { id, role, text: clean, media: refs } : { id, role, text: clean };
}

/** Kiểm thân PUT; sai thì null. */
export function readPutBody(raw: unknown, now = Date.now()): { characterId: CharacterId; at: number; messages: HistoryMessage[] } | null {
  if (!raw || typeof raw !== "object") return null;
  const { characterId, at, messages } = raw as Record<string, unknown>;
  const character = typeof characterId === "string" ? getCharacter(characterId) : undefined;
  if (!character || !Array.isArray(messages) || messages.length === 0 || messages.length > MAX_PUT_MESSAGES) return null;
  const clean: HistoryMessage[] = [];
  const seen = new Set<string>();
  for (const m of messages) {
    const ok = readMessage(m);
    if (!ok || seen.has(ok.id)) return null;
    seen.add(ok.id);
    clean.push(ok);
  }
  const when = typeof at === "number" && Number.isFinite(at) && at > 0 ? Math.min(at, now) : now;
  return { characterId: character.id, at: when, messages: clean };
}
