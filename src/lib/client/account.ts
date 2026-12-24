import { useSyncExternalStore } from "react";
import { LOGIN_HINT_COOKIE, loginHref, needsLogin, type PublicUser } from "@/lib/authProtocol";

// Trạng thái tài khoản phía trình duyệt (Phase 12).
// - Cookie dvhk_dn (trình duyệt đọc được) cho biết máy này đang đăng nhập; máy chủ không tin cookie này.
// - Tên, email, ảnh lấy từ /api/auth/me, nhớ tạm trong localStorage để thanh trên cùng hiện ngay khi tải lại trang
//   và khi CSDL đang ngủ.

export type AccountState =
  | { status: "unknown" }
  | { status: "guest" }
  | { status: "user"; user: PublicUser | null };

const CACHE_KEY = "dvhk:tai-khoan:v1";
const SERVER: AccountState = { status: "unknown" };

/** Mã ngắn của tài khoản đang đăng nhập ở máy này (từ cookie dvhk_dn); chưa đăng nhập thì null. */
export function accountKey(): string | null {
  if (typeof document === "undefined") return null;
  return new RegExp(`(?:^|;\\s*)${LOGIN_HINT_COOKIE}=([0-9a-f]{12})(?:;|$)`).exec(document.cookie)?.[1] ?? null;
}

export function hasLoginHint(): boolean {
  return accountKey() !== null;
}

function readCache(): PublicUser | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as PublicUser;
    return typeof u?.name === "string" && typeof u?.email === "string" ? u : null;
  } catch {
    return null;
  }
}

function writeCache(u: PublicUser | null): void {
  try {
    if (u) localStorage.setItem(CACHE_KEY, JSON.stringify(u));
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    // bỏ qua
  }
}

let state: AccountState = SERVER;
let started = false;
const listeners = new Set<() => void>();

function set(next: AccountState): void {
  state = next;
  if (typeof document !== "undefined") document.documentElement.dataset.auth = next.status === "user" ? "1" : "0";
  for (const fn of listeners) fn();
}

/** Hỏi lại máy chủ tài khoản đang đăng nhập. */
export async function refreshAccount(): Promise<void> {
  if (!hasLoginHint()) {
    writeCache(null);
    set({ status: "guest" });
    return;
  }
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (res.status === 401) {
      writeCache(null);
      set({ status: "guest" });
      return;
    }
    if (!res.ok) return; // CSDL đang ngủ hay lỗi: giữ thông tin đã nhớ
    const data = (await res.json()) as { user?: PublicUser };
    if (data.user) {
      writeCache(data.user);
      set({ status: "user", user: data.user });
    }
  } catch {
    // mất mạng: giữ nguyên
  }
}

function start(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  if (hasLoginHint()) {
    set({ status: "user", user: readCache() });
    void refreshAccount();
  } else {
    writeCache(null);
    set({ status: "guest" });
  }
  // Đăng nhập / đăng xuất ở thẻ khác: cập nhật khi quay lại thẻ này.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const hinted = hasLoginHint();
    if (hinted !== (state.status === "user")) void refreshAccount();
  });
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  start();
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
  return needsLogin(href) && !hasLoginHint() ? loginHref(href) : href;
}

/** Đăng xuất: xóa phiên ở máy chủ và cookie, quên thông tin đã nhớ. false: chưa đăng xuất được (máy chủ không trả lời). */
export async function logout(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/dang-xuat", { method: "POST", cache: "no-store" });
    if (!res.ok) return false;
  } catch {
    // Cookie phiên là HttpOnly, chỉ máy chủ xóa được: không báo đăng xuất khi thật ra vẫn còn đăng nhập.
    return false;
  }
  writeCache(null);
  set({ status: "guest" });
  return true;
}

/** Xóa tài khoản và toàn bộ dữ liệu trên máy chủ. Trả mã lỗi nếu không xóa được. */
export async function deleteAccount(): Promise<"ok" | "unavailable" | "rate-limited" | "network"> {
  try {
    const res = await fetch("/api/tai-khoan", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ xacNhan: "XOA" }),
      cache: "no-store",
    });
    if (res.status === 429) return "rate-limited";
    if (res.ok || res.status === 401) {
      writeCache(null);
      set({ status: "guest" });
      return "ok";
    }
    return "unavailable";
  } catch {
    return "network";
  }
}
