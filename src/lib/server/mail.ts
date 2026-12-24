import "server-only";

import { Google } from "arctic";
import { getCharacter } from "@/lib/characters";
import type { CleanFeedback } from "@/lib/feedbackProtocol";
import { logEmail } from "@/lib/server/requestGuard";

// Gửi mail qua Gmail API bằng tài khoản Gmail của nhóm (Phase 12).
// Render gói miễn phí chặn cổng SMTP nên gửi qua HTTPS. Mail đi từ chính máy chủ Google, qua được SPF/DKIM/DMARC
// của gmail.com nên vào hộp thư chính. Mail là "cố gắng gửi": lỗi chỉ ghi log, không làm hỏng đăng nhập hay chat.
//
// Biến môi trường: MAIL_GOOGLE_CLIENT_ID, MAIL_GOOGLE_CLIENT_SECRET, MAIL_GOOGLE_REFRESH_TOKEN (lấy bằng
// npm run mail:lay-token), MAIL_FROM (Gmail của nhóm), FEEDBACK_TO (nhận góp ý), MAIL_DAILY_CAP (mặc định 300/ngày).

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

type Env = Record<string, string | undefined>;

export function mailConfigured(env: Env = process.env): boolean {
  return !!(env.MAIL_GOOGLE_CLIENT_ID?.trim() && env.MAIL_GOOGLE_CLIENT_SECRET?.trim() && env.MAIL_GOOGLE_REFRESH_TOKEN?.trim() && env.MAIL_FROM?.trim());
}

let cachedToken: { value: string; until: number } | null = null;

async function accessToken(env: Env): Promise<string> {
  if (cachedToken && cachedToken.until > Date.now() + 60_000) return cachedToken.value;
  // Redirect URI không dùng khi làm mới mã; arctic vẫn cần một giá trị.
  const g = new Google(env.MAIL_GOOGLE_CLIENT_ID!.trim(), env.MAIL_GOOGLE_CLIENT_SECRET!.trim(), "http://localhost");
  const tokens = await g.refreshAccessToken(env.MAIL_GOOGLE_REFRESH_TOKEN!.trim());
  cachedToken = { value: tokens.accessToken(), until: tokens.accessTokenExpiresAt().getTime() };
  return cachedToken.value;
}

// ---- Dựng thư MIME (UTF-8, tiếng Việt đủ dấu) ----

/** Tiêu đề có dấu: mã hóa RFC 2047 dạng base64. */
export function encodeHeader(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
}

/** "Tên <email>" với tên có dấu. */
export function formatAddress(email: string, name?: string): string {
  return name ? `${encodeHeader(name)} <${email}>` : email;
}

const wrap76 = (b64: string) => b64.replace(/.{1,76}/g, "$&\r\n").trimEnd();
const safeHeader = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export function buildMime(m: MailMessage, from: string, boundary = `dvhk-${Date.now().toString(36)}`): string {
  const head = [
    `From: ${from}`,
    `To: ${safeHeader(m.to)}`,
    ...(m.replyTo ? [`Reply-To: ${safeHeader(m.replyTo)}`] : []),
    `Subject: ${encodeHeader(safeHeader(m.subject))}`,
    "MIME-Version: 1.0",
  ];
  const part = (type: string, body: string) =>
    [`Content-Type: ${type}; charset="UTF-8"`, "Content-Transfer-Encoding: base64", "", wrap76(Buffer.from(body, "utf8").toString("base64"))].join("\r\n");
  if (!m.html) return [...head, part("text/plain", m.text)].join("\r\n");
  return [
    ...head,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    part("text/plain", m.text),
    `--${boundary}`,
    part("text/html", m.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

// ---- Trần số mail mỗi ngày (cửa sổ trượt 24 giờ, trong tiến trình) ----

const sentAt: number[] = [];
function underDailyCap(env: Env): boolean {
  const cap = Number(env.MAIL_DAILY_CAP) > 0 ? Number(env.MAIL_DAILY_CAP) : 300;
  const from = Date.now() - 86400_000;
  while (sentAt.length && sentAt[0] < from) sentAt.shift();
  return sentAt.length < cap;
}

/** Gửi một mail. Trả true nếu Gmail nhận; lỗi thì ghi log (không lộ email khi LOG_USER_TEXT tắt) và trả false. */
export async function sendMail(m: MailMessage, env: Env = process.env): Promise<boolean> {
  const tag = `tới ${logEmail(m.to)}`;
  if (!mailConfigured(env)) {
    console.warn(`[mail] Chưa cấu hình Gmail API: bỏ qua mail ${tag}.`);
    return false;
  }
  if (!underDailyCap(env)) {
    console.error(`[mail] Đã chạm trần mail trong 24 giờ: bỏ qua mail ${tag}.`);
    return false;
  }
  try {
    const from = formatAddress(env.MAIL_FROM!.trim(), "Đại Việt Họa Ký");
    const raw = Buffer.from(buildMime(m, from), "utf8").toString("base64url");
    const token = await accessToken(env);
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 15_000);
    try {
      const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ raw }),
        signal: ac.signal,
      });
      if (!res.ok) {
        if (res.status === 401) cachedToken = null;
        const detail = (await res.text()).slice(0, 300).replace(/\s+/g, " ");
        console.error(`[mail] Gmail API trả ${res.status} khi gửi ${tag}: ${detail}`);
        return false;
      }
    } finally {
      clearTimeout(timer);
    }
    sentAt.push(Date.now());
    console.log(`[mail] Đã gửi mail ${tag}.`);
    return true;
  } catch (e) {
    console.error(`[mail] Lỗi gửi mail ${tag}: ${(e as Error).message}`);
    return false;
  }
}

// ---- Nội dung mail ----

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Mail xác nhận tạo tài khoản. */
export function welcomeMail(to: string, name: string, appUrl: string): MailMessage {
  const greet = name ? `Chào ${name},` : "Chào bạn,";
  const lines = [
    greet,
    "",
    "Tài khoản Đại Việt Họa Ký của bạn đã được tạo bằng tài khoản Google này. Từ giờ bạn đăng nhập ở máy nào cũng thấy các cuộc trò chuyện của mình với Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi và Quang Trung.",
    "",
    "App lưu tên, email, ảnh đại diện Google và các cuộc trò chuyện của bạn trên máy chủ cơ sở dữ liệu đặt ở Mỹ, chỉ để bạn đăng nhập và xem lại lịch sử. Bạn xóa được từng cuộc trò chuyện ở trang Lịch sử, hoặc xóa hẳn tài khoản trong menu ảnh đại diện.",
    "",
    "Lời của các nhân vật do AI viết nên có thể sai. Thấy chỗ nào sai sử, bạn bấm \"Báo sai sử\" ngay dưới lời đáp để nhóm sửa.",
    "",
    `Vào trò chuyện: ${appUrl}`,
    "",
    "Nếu bạn không tạo tài khoản này, cứ bỏ qua mail; không ai dùng được tài khoản Google của bạn qua app.",
    "",
    "Nhóm Đại Việt Họa Ký",
  ];
  const text = lines.join("\n");
  const html = `<!doctype html><html lang="vi"><body style="margin:0;padding:24px;background:#fbf6ea;color:#23180f;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6">
<div style="max-width:560px;margin:0 auto">
<p>${esc(greet)}</p>
<p>Tài khoản <b>Đại Việt Họa Ký</b> của bạn đã được tạo bằng tài khoản Google này. Từ giờ bạn đăng nhập ở máy nào cũng thấy các cuộc trò chuyện của mình với Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi và Quang Trung.</p>
<p>App lưu tên, email, ảnh đại diện Google và các cuộc trò chuyện của bạn trên máy chủ cơ sở dữ liệu đặt ở Mỹ, chỉ để bạn đăng nhập và xem lại lịch sử. Bạn xóa được từng cuộc trò chuyện ở trang Lịch sử, hoặc xóa hẳn tài khoản trong menu ảnh đại diện.</p>
<p>Lời của các nhân vật do AI viết nên có thể sai. Thấy chỗ nào sai sử, bạn bấm "Báo sai sử" ngay dưới lời đáp để nhóm sửa.</p>
<p><a href="${esc(appUrl)}" style="color:#9b2c1f">Vào trò chuyện</a></p>
<p style="color:#57412c;font-size:14px">Nếu bạn không tạo tài khoản này, cứ bỏ qua mail; không ai dùng được tài khoản Google của bạn qua app.</p>
<p>Nhóm Đại Việt Họa Ký</p>
</div></body></html>`;
  return { to, subject: "Tài khoản Đại Việt Họa Ký đã sẵn sàng", text, html };
}

/** Mail góp ý gửi về nhóm. Chỉ có chữ thuần nên nội dung người dùng gõ không chạy được mã hay giả định dạng. */
export function feedbackMail(to: string, f: CleanFeedback, at: Date, email: string | null): MailMessage {
  const who = f.characterId ? (getCharacter(f.characterId)?.name ?? f.characterId) : null;
  const when = new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(at);
  const lines = [
    f.kind === "sai-su" ? `Báo sai sử, lời của ${who}` : "Góp ý chung",
    `Lúc: ${when} (giờ Việt Nam)`,
    `Người gửi: ${email ?? "chưa đăng nhập, hoặc chưa đọc được tài khoản"}`,
    "",
    "Nội dung góp ý:",
    f.body,
  ];
  if (f.question) lines.push("", "Câu hỏi:", f.question);
  if (f.reply) lines.push("", "Lời đáp bị báo:", f.reply);
  return {
    to,
    subject: f.kind === "sai-su" ? `[Báo sai sử] ${who}` : "[Góp ý] Đại Việt Họa Ký",
    text: lines.join("\n"),
    ...(email ? { replyTo: email } : {}),
  };
}
