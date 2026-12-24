import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ACCOUNT_KEY_RE } from "@/lib/authProtocol";

// Cookie phiên ký HMAC (Phase 12). Không import "server-only" vì src/proxy.ts cũng dùng file này.
// Máy chủ không lưu gì về người dùng: kiểm phiên chỉ là kiểm chữ ký, nên không làm chậm chữ đầu.

export interface SessionClaims {
  /** Mã ngẫu nhiên của lần đăng nhập này, để hủy được khi đăng xuất. */
  sid: string;
  /** Mã tài khoản trên máy của người dùng (12 ký tự ngẫu nhiên, không gắn với danh tính nào). */
  key: string;
  /** Hạn (giây Unix). */
  exp: number;
}

let random: string | undefined;

/**
 * Khóa ký phiên. Có AUTH_SECRET thì dùng; không thì suy ra từ một khóa máy chủ đã có sẵn, để triển khai không phải khai
 * thêm biến nào mà phiên vẫn còn hiệu lực sau khi máy chủ khởi động lại. Không có khóa nào thì sinh ngẫu nhiên cho tiến trình này.
 */
export function authSecret(env: Record<string, string | undefined> = process.env): string {
  const own = env.AUTH_SECRET?.trim();
  if (own && own.length >= 32) return own;
  const other = env.PAINTING_BRIEF_SECRET?.trim() || env.GEMINI_API_KEYS?.trim();
  if (other) return createHmac("sha256", other).update("dvhk:phien-dang-nhap").digest("base64url");
  return (random ??= randomBytes(32).toString("base64url"));
}

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(`phien:${body}`).digest("base64url");

export const newSessionId = (): string => randomBytes(18).toString("base64url");

export function encodeSession(c: SessionClaims, secret: string): string {
  const body = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

/** Kiểm chữ ký và hạn; sai hay hết hạn thì null. */
export function decodeSession(token: string | undefined, secret: string, nowSec = Math.floor(Date.now() / 1000)): SessionClaims | null {
  if (!token || token.length > 500) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionClaims;
    return typeof c.sid === "string" && ACCOUNT_KEY_RE.test(c.key) && typeof c.exp === "number" && c.exp > nowSec ? c : null;
  } catch {
    return null;
  }
}

/** Đọc một cookie từ header Cookie. */
export function cookieFrom(header: string | null | undefined, name: string): string | undefined {
  for (const part of header?.split(";") ?? []) {
    const i = part.indexOf("=");
    if (i < 0 || part.slice(0, i).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}
