import "server-only";

import { createMemoryStore } from "./memoryStore";
import { createPgStore } from "./pgStore";
import type { Store } from "./types";

export type { Store, UserRecord } from "./types";

let store: Store | null | undefined;

/**
 * Kho dữ liệu đang dùng. Có DATABASE_URL thì Postgres. Ở máy chưa có DATABASE_URL thì kho trong bộ nhớ (chỉ để chạy
 * thử, mất khi khởi động lại). Trên Render mà thiếu DATABASE_URL thì null: các API tài khoản trả 503.
 */
export function getStore(env: Record<string, string | undefined> = process.env): Store | null {
  if (store !== undefined) return store;
  const url = env.DATABASE_URL?.trim();
  if (url) {
    store = createPgStore(url);
  } else if (!env.RENDER) {
    console.warn("[db] Chưa có DATABASE_URL: dùng kho tạm trong bộ nhớ (chỉ chạy thử ở máy, mất khi khởi động lại).");
    store = createMemoryStore();
  } else {
    console.error("[db] Thiếu DATABASE_URL trên Render: tài khoản và lịch sử không hoạt động.");
    store = null;
  }
  return store;
}

/** Chạy một thao tác CSDL có hạn chờ; quá hạn thì ném lỗi (để API trả 503 thay vì treo). */
export async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        t = setTimeout(() => reject(new Error(`CSDL quá ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(t);
  }
}

/** Chỉ cho test: thay kho. */
export function __setStoreForTest(s: Store | null | undefined): void {
  store = s;
}
