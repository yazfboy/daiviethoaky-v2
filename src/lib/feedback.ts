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
  /** Nội dung dài hơn sức chứa của link: thư mở ra chỉ có lời nhắc dán bản đã chép. */
  needsPaste: boolean;
}

export function feedbackMail(text: string, about: FeedbackContext | null, now = new Date()): FeedbackMail {
  const name = about ? (getCharacter(about.characterId)?.name ?? about.characterId) : null;
  const subject = about ? `[Báo sai sử] ${name}` : "[Góp ý] Đại Việt Họa Ký";
  const lines = [text.trim()];
  if (about) {
    lines.push("", "---", `Nhân vật: ${name}`, `Lúc báo: ${now.toLocaleString("vi-VN")}`);
    if (about.question) lines.push("", "Câu hỏi:", about.question);
    lines.push("", "Lời đáp bị báo:", about.reply);
  }
  const body = lines.join("\n");
  const whole = link(subject, body);
  if (whole.length <= MAX_MAILTO) return { subject, body, href: whole, needsPaste: false };
  return { subject, body, href: link(subject, "(Nội dung đã được chép sẵn, bạn dán vào đây: Ctrl+V, hoặc nhấn giữ rồi chọn Dán.)"), needsPaste: true };
}
