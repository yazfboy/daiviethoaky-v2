import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Mã phiên đăng nhập ký HMAC (Phase 12). Không import "server-only" vì src/proxy.ts cũng dùng file này.
//
// Cookie: "<sid>.<uid>.<exp>.<sig>"
//   sid: 24 byte ngẫu nhiên (base64url); trong CSDL chỉ lưu SHA-256 của sid, lộ CSDL không dựng lại được cookie.
//   uid: mã tài khoản (uuid), exp: hạn (giây Unix), sig: HMAC-SHA256 của 3 phần trên bằng AUTH_SECRET.
// Các API AI chỉ kiểm chữ ký (không gọi CSDL) nên không làm chậm chữ đầu và vẫn chạy khi CSDL đang ngủ.

export interface SessionClaims {
  sid: string;
  uid: string;
  exp: number;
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

/** SHA-256 của sid: khóa của bảng phiên trong CSDL. */
export function hashSessionId(sid: string): string {
  return createHash("sha256").update(sid).digest("hex");
}

/** Mã ngắn của tài khoản cho cookie dvhk_dn: trình duyệt dùng để tách bộ nhớ tạm theo tài khoản, không suy ra được uid. */
export function accountKey(uid: string): string {
  return createHash("sha256").update(`tk:${uid}`).digest("hex").slice(0, 12);
}

export function encodeSession(c: SessionClaims, secret: string): string {
  const payload = `${c.sid}.${c.uid}.${c.exp}`;
  return `${payload}.${sign(payload, secret)}`;
}

const SID_RE = /^[A-Za-z0-9_-]{32}$/;
const UID_RE = /^[0-9a-f-]{36}$/;

/** Kiểm chữ ký và hạn; sai hay hết hạn thì null. */
export function decodeSession(token: string | undefined, secret: string | null, nowSec = Math.floor(Date.now() / 1000)): SessionClaims | null {
  if (!token || !secret || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [sid, uid, expRaw, sig] = parts;
  if (!SID_RE.test(sid) || !UID_RE.test(uid) || !/^\d{1,12}$/.test(expRaw)) return null;
  const expected = Buffer.from(sign(`${sid}.${uid}.${expRaw}`, secret));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  const exp = Number(expRaw);
  if (exp <= nowSec) return null;
  return { sid, uid, exp };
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

/** Ký / mở một gói dữ liệu nhỏ có hạn (cookie tạm của bước OAuth và bước đồng ý). */
export function sealValue(data: unknown, ttlSec: number, secret: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const body = b64(Buffer.from(JSON.stringify({ d: data, e: nowSec + ttlSec })));
  return `${body}.${sign(`seal:${body}`, secret)}`;
}

export function unsealValue<T>(token: string | undefined, secret: string | null, nowSec = Math.floor(Date.now() / 1000)): T | null {
  if (!token || !secret || token.length > 4000) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const body = token.slice(0, i);
  const expected = Buffer.from(sign(`seal:${body}`, secret));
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
