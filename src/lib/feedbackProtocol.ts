import { getCharacter, type CharacterId } from "@/lib/characters";

// Góp ý chung và "Báo sai sử" (Phase 12): POST /api/gop-y.

export const FEEDBACK_MAX_CHARS = 2000;
const CONTEXT_MAX_CHARS = 8000;

export interface FeedbackBody {
  kind: "chung" | "sai-su";
  body: string;
  /** Chỉ có ở "sai-su": nhân vật, câu hỏi và lời đáp bị báo. */
  characterId?: string;
  question?: string | null;
  reply?: string;
}

export interface CleanFeedback {
  kind: "chung" | "sai-su";
  body: string;
  characterId: CharacterId | null;
  question: string | null;
  reply: string | null;
}

const text = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\u0000/g, "").trim().slice(0, max) : "");

/** Kiểm nội dung gửi lên; để trống hay thiếu lời đáp bị báo thì null. */
export function readFeedback(raw: unknown): CleanFeedback | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const body = text(r.body, FEEDBACK_MAX_CHARS);
  if (!body) return null;
  if (r.kind === "chung") return { kind: "chung", body, characterId: null, question: null, reply: null };
  if (r.kind !== "sai-su") return null;
  const character = typeof r.characterId === "string" ? getCharacter(r.characterId) : undefined;
  const reply = text(r.reply, CONTEXT_MAX_CHARS);
  if (!character || !reply) return null;
  return { kind: "sai-su", body, characterId: character.id, question: text(r.question, CONTEXT_MAX_CHARS) || null, reply };
}
