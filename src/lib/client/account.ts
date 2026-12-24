import { useSyncExternalStore } from "react";
import { LOGIN_HINT_COOKIE, loginHref, needsLogin } from "@/lib/authProtocol";

// Tài khoản trên máy (Phase 12): tên và mật khẩu đã băm nằm trong localStorage của trình duyệt này, không gửi đi đâu.
// Tài khoản giữ lịch sử của mỗi người riêng ra khi dùng chung máy. Đây không phải két khóa: lịch sử không mã hóa, người
// rành kỹ thuật ngồi vào máy vẫn mở được (thông báo dữ liệu có nói rõ). Quên mật khẩu thì không lấy lại được.

const STORE_KEY = "dvhk:tai-khoan:v2";
const ITERATIONS = 300_000;
export const NAME_MIN = 2;
export const NAME_MAX = 30;
export const PASSWORD_MIN = 6;

interface LocalAccount {
  /** Mã ngẫu nhiên 12 ký tự: khóa của lịch sử, gửi lên máy chủ để cấp phiên. */
  key: string;
  name: string;
  salt: string;
  hash: string;
  iterations: number;
  /** Lúc xác nhận đủ 18 tuổi và đồng ý thông báo dữ liệu (mili giây). */
  agreedAt: number;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));

/** "  Đào  Sơn " và "đào sơn" là một tên. */
const cleanName = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim();
const sameName = (a: string, b: string) => cleanName(a).toLocaleLowerCase("vi") === cleanName(b).toLocaleLowerCase("vi");

function readAll(): LocalAccount[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "[]") as LocalAccount[];
    return Array.isArray(list) ? list.filter((a) => typeof a?.key === "string" && typeof a.name === "string" && typeof a.hash === "string") : [];
  } catch {
    return [];
  }
}

const writeAll = (list: LocalAccount[]) => window.localStorage.setItem(STORE_KEY, JSON.stringify(list));

export const accountNames = (): string[] => readAll().map((a) => a.name);

async function hashPassword(password: string, salt: string, iterations: number): Promise<string> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations }, material, 256);
  return hex(new Uint8Array(bits));
}

export type AuthResult = "ok" | "name-taken" | "no-account" | "wrong-password" | "storage-blocked" | "insecure" | "rate-limited" | "network";

/** Xin máy chủ một phiên cho tài khoản này. Chỉ gửi mã ngẫu nhiên, không gửi tên hay mật khẩu. */
async function openSession(key: string): Promise<AuthResult> {
  try {
    const res = await fetch("/api/auth/vao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, dongY: true }),
      cache: "no-store",
    });
    return res.ok ? "ok" : res.status === 429 ? "rate-limited" : "network";
  } catch {
    return "network";
  }
}

/** crypto.subtle chỉ có ở https hoặc localhost. */
const canHash = () => typeof crypto !== "undefined" && !!crypto.subtle;

/** Tạo tài khoản rồi đăng nhập. Người gọi đã hỏi xác nhận 18+ và thông báo dữ liệu. */
export async function createAccount(rawName: string, password: string): Promise<AuthResult> {
  if (!canHash()) return "insecure";
  const name = cleanName(rawName);
  if (readAll().some((a) => sameName(a.name, name))) return "name-taken";
  const salt = randomHex(16);
  const account: LocalAccount = {
    key: randomHex(6),
    name,
    salt,
    hash: await hashPassword(password, salt, ITERATIONS),
    iterations: ITERATIONS,
    agreedAt: Date.now(),
  };
  const session = await openSession(account.key);
  if (session !== "ok") return session;
  try {
    writeAll([...readAll(), account]);
  } catch {
    await logout();
    return "storage-blocked";
  }
  return "ok";
}

export async function signIn(rawName: string, password: string): Promise<AuthResult> {
  if (!canHash()) return "insecure";
  const account = readAll().find((a) => sameName(a.name, rawName));
  if (!account) return "no-account";
  if ((await hashPassword(password, account.salt, account.iterations)) !== account.hash) return "wrong-password";
  return openSession(account.key);
}

/** Bỏ tài khoản khỏi máy này (lịch sử xóa riêng, xem historyStore). */
export function removeAccount(key: string): void {
  writeAll(readAll().filter((a) => a.key !== key));
}

/** false: chưa đăng xuất được vì máy chủ không trả lời; cookie phiên là HttpOnly, chỉ máy chủ xóa được. */
export async function logout(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/dang-xuat", { method: "POST", cache: "no-store" });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  set({ status: "guest" });
  return true;
}

// ---- Trạng thái cho giao diện ----

export type AccountState = { status: "unknown" } | { status: "guest" } | { status: "user"; user: { name: string } };
const SERVER: AccountState = { status: "unknown" };

/** Mã tài khoản đang đăng nhập ở máy này (từ cookie dvhk_dn); chưa đăng nhập thì null. */
export function accountKey(): string | null {
  if (typeof document === "undefined") return null;
  return new RegExp(`(?:^|;\\s*)${LOGIN_HINT_COOKIE}=([0-9a-f]{12})(?:;|$)`).exec(document.cookie)?.[1] ?? null;
}

let state: AccountState = SERVER;
let started = false;
const listeners = new Set<() => void>();

function set(next: AccountState): void {
  state = next;
  document.documentElement.dataset.auth = next.status === "user" ? "1" : "0";
  for (const fn of listeners) fn();
}

function refresh(): void {
  const key = accountKey();
  const account = key ? readAll().find((a) => a.key === key) : undefined;
  if (account) {
    if (state.status !== "user" || state.user.name !== account.name) set({ status: "user", user: { name: account.name } });
    return;
  }
  set({ status: "guest" });
  // Còn phiên mà tài khoản không còn trong trình duyệt (vd người dùng xóa dữ liệu trang): bỏ phiên, mời đăng nhập lại.
  if (key) {
    void logout().then((ok) => {
      if (ok && needsLogin(window.location.pathname)) window.location.assign(loginHref(window.location.pathname));
    });
  }
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  if (!started) {
    started = true;
    refresh();
    // Đăng nhập, đăng xuất ở thẻ khác: cập nhật khi quay lại thẻ này.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") refresh();
    });
  }
  return () => listeners.delete(fn);
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}

/** Đường dẫn thực sự sẽ mở: trang cần đăng nhập mà máy chưa đăng nhập thì sang trang đăng nhập. */
export function gatedHref(href: string): string {
  return needsLogin(href) && !accountKey() ? loginHref(href) : href;
}
