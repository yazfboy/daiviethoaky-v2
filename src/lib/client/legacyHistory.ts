import { CHARACTERS, type CharacterId } from "@/lib/characters";
import { accountKey } from "@/lib/client/account";
import { loadHistory, newId } from "@/lib/client/chatStorage";
import { answered, putMessages } from "@/lib/client/historyStore";

// Lịch sử cũ trong trình duyệt (trước Phase 12): hỏi người dùng có đưa lên tài khoản không.
// - Đồng ý: mỗi nhân vật thành một cuộc trong tài khoản, lên đủ rồi mới xóa bản cũ. Mã cuộc được ghi vào bản cũ trước
//   khi gửi nên đứt giữa chừng, bấm lại hay mở hai thẻ đều không nhân đôi.
// - Từ chối: không gửi gì lên máy chủ, không hỏi lại tài khoản này; bản cũ vẫn nằm ở máy, đưa lên sau được ở trang Lịch sử.

const oldKey = (characterId: string) => `dvhk:chat:v1:${characterId}`;
const declinedKey = () => `dvhk:lich-su-cu:${accountKey()}`;

export interface LegacyItem {
  characterId: CharacterId;
  name: string;
  turns: number;
}

export function legacyItems(): LegacyItem[] {
  return CHARACTERS.flatMap((c) => {
    const turns = answered(loadHistory(c.id)).filter((m) => m.role === "user").length;
    return turns > 0 ? [{ characterId: c.id, name: c.name, turns }] : [];
  });
}

export function legacyDeclined(): boolean {
  try {
    return window.localStorage.getItem(declinedKey()) === "1";
  } catch {
    return true;
  }
}

export function declineLegacy(): void {
  try {
    window.localStorage.setItem(declinedKey(), "1");
  } catch {
    // bỏ qua
  }
}

/** Mã cuộc dành cho bản cũ này trong tài khoản đang dùng (ghi lại vào bản cũ), và lần chat cuối. */
function reserve(characterId: string): { id: string; at: number } {
  const account = accountKey() ?? "";
  const data = JSON.parse(window.localStorage.getItem(oldKey(characterId)) ?? "{}") as { savedAt?: number; cuoc?: Record<string, string> };
  const id = data.cuoc?.[account] ?? newId();
  if (!data.cuoc?.[account]) {
    window.localStorage.setItem(oldKey(characterId), JSON.stringify({ ...data, cuoc: { ...data.cuoc, [account]: id } }));
  }
  return { id, at: typeof data.savedAt === "number" ? data.savedAt : Date.now() };
}

export async function importLegacy(): Promise<"ok" | "auth" | "full" | "error"> {
  for (const item of legacyItems()) {
    const messages = answered(loadHistory(item.characterId)).filter((m) => m.text.trim());
    const { id, at } = reserve(item.characterId);
    const r = await putMessages(id, item.characterId, at, messages);
    // "gone": đã đưa lên rồi và người dùng đã xóa cuộc đó, không đưa lên lại.
    if (!r.ok && r.reason !== "gone") return r.reason === "auth" || r.reason === "full" ? r.reason : "error";
    window.localStorage.removeItem(oldKey(item.characterId));
  }
  return "ok";
}
