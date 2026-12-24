import { getCharacter } from "@/lib/characters";
import { AUTHOR } from "@/lib/contact";

// Góp ý và "Báo sai sử" (Phase 12): app không gửi mail thay người dùng mà mở ứng dụng mail của họ với nội dung điền sẵn.

export const FEEDBACK_MAX_CHARS = 1000;

export interface FeedbackContext {
  characterId: string;
  question: string | null;
  reply: string;
}

/** Link mailto dài quá thì Windows và nhiều ứng dụng mail cắt mất hoặc không mở. */
const MAX_MAILTO = 1900;

const link = (subject: string, body: string) =>
  `mailto:${AUTHOR.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;

export interface FeedbackMail {
  subject: string;
  /** Nội dung đầy đủ, để chép. */
  body: string;
  href: string;
  /** Chính lời góp ý đã dài hơn sức chứa của link: thư mở ra trống, người dùng phải dán nội dung vào. */
  needsPaste: boolean;
}

export function feedbackMail(text: string, about: FeedbackContext | null, now = new Date()): FeedbackMail {
  const name = about ? (getCharacter(about.characterId)?.name ?? about.characterId) : null;
  const subject = about ? `[Báo sai sử] ${name}` : "[Góp ý] Đại Việt Họa Ký";
  const compose = (reply: string) => {
    if (!about) return text.trim();
    const question = about.question ? ["", "Câu hỏi:", about.question] : [];
    return [text.trim(), "", "---", `Nhân vật: ${name}`, `Lúc báo: ${now.toLocaleString("vi-VN")}`, ...question, "", "Lời đáp bị báo:", reply].join("\n");
  };
  const body = compose(about?.reply ?? "");
  const fits = (b: string) => link(subject, b).length <= MAX_MAILTO;
  if (fits(body)) return { subject, body, href: link(subject, body), needsPaste: false };
  if (about) {
    // Trích phần đầu lời đáp dài nhất còn vừa: đủ để nhận ra lượt nào.
    const letters = Array.from(about.reply);
    let [lo, hi] = [0, letters.length];
    const cut = (n: number) => compose(`${letters.slice(0, n).join("").trimEnd()}… (đã rút gọn)`);
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (fits(cut(mid))) lo = mid;
      else hi = mid - 1;
    }
    if (lo >= 40) return { subject, body, href: link(subject, cut(lo)), needsPaste: false };
  }
  return { subject, body, href: link(subject, "(Dán nội dung góp ý vào đây: Ctrl+V, hoặc nhấn giữ rồi chọn Dán.)"), needsPaste: true };
}
