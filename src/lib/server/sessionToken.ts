import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Phiên đăng nhập ký HMAC (Phase 12). Không import "server-only" vì src/proxy.ts cũng dùng file này.
//
// Máy chủ không có cơ sở dữ liệu và không lưu gì về người dùng: tên, email, ảnh Google nằm ngay trong cookie phiên
// (HttpOnly, đã ký nên không sửa được). Kiểm phiên chỉ là kiểm chữ ký, không gọi đi đâu, nên không làm chậm chữ đầu.

export interface SessionClaims {
  /** Mã ngẫu nhiên của lần đăng nhập này, để hủy được khi đăng xuất. */
  sid: string;
  /** Mã tài khoản, suy ra từ mã Google (accountId). */
  uid: string;
  /** Hạn (giây Unix). */
  exp: number;
  name: string;
  email: string;
  picture: string | null;
}

const DEV_SECRET = "dvhk-dev-secret-chi-dung-o-may-khong-dung-tren-render";
let warned = false;

/** Khóa ký phiên. Ở máy thiếu AUTH_SECRET thì dùng khóa cố định cho dev; trên Render thiếu khóa thì không ký được. */
export function authSecret(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.AUTH_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (env.RENDER) return null;
  if (!warned) {
    warned = true;
    console.warn("[auth] Thiếu AUTH_SECRET (≥ 32 ký tự): dùng khóa dev cố định, chỉ hợp lệ khi chạy ở máy.");
  }
  return DEV_SECRET;
}

const b64 = (buf: Buffer) => buf.toString("base64url");

function sign(payload: string, secret: string): string {
  return b64(createHmac("sha256", secret).update(payload).digest());
}

export function newSessionId(): string {
  return b64(randomBytes(24));
}

/** Mã tài khoản cố định cho một tài khoản Google. */
export function accountId(googleSub: string): string {
  return createHash("sha256").update(`google:${googleSub}`).digest("hex").slice(0, 32);
}

/** Mã ngắn cho cookie dvhk_dn: trình duyệt dùng để tách lịch sử theo tài khoản, không suy ra được mã tài khoản. */
export function accountKey(uid: string): string {
  return createHash("sha256").update(`tk:${uid}`).digest("hex").slice(0, 12);
}

export function encodeSession(c: SessionClaims, secret: string, nowSec = Math.floor(Date.now() / 1000)): string {
  return sealValue("phien", c, c.exp - nowSec, secret, nowSec);
}

/** Kiểm chữ ký và hạn; sai hay hết hạn thì null. */
export function decodeSession(token: string | undefined, secret: string | null, nowSec = Math.floor(Date.now() / 1000)): SessionClaims | null {
  const c = unsealValue<SessionClaims>("phien", token, secret, nowSec);
  return c && typeof c.sid === "string" && typeof c.uid === "string" && typeof c.exp === "number" && typeof c.email === "string" ? c : null;
}

/** Đọc một cookie từ header Cookie. */
export function cookieFrom(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/** Các loại gói đã ký. Loại nằm trong chữ ký nên gói của bước này không dùng thay cho bước khác được. */
export type SealKind = "phien" | "oauth" | "dang-ky" | "dong-y";

/** Ký một gói dữ liệu nhỏ có hạn để đặt vào cookie. */
export function sealValue(kind: SealKind, data: unknown, ttlSec: number, secret: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const body = b64(Buffer.from(JSON.stringify({ d: data, e: nowSec + ttlSec })));
  return `${body}.${sign(`${kind}:${body}`, secret)}`;
}

export function unsealValue<T>(kind: SealKind, token: string | undefined, secret: string | null, nowSec = Math.floor(Date.now() / 1000)): T | null {
  if (!token || !secret || token.length > 4000) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const body = token.slice(0, i);
  const expected = Buffer.from(sign(`${kind}:${body}`, secret));
  const got = Buffer.from(token.slice(i + 1));
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { d: T; e: number };
    if (typeof parsed.e !== "number" || parsed.e <= nowSec) return null;
    return parsed.d;
  } catch {
    return null;
  }
}
