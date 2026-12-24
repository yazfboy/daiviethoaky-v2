import "server-only";

import type { RateFlow } from "@/lib/guardProtocol";

// Giới hạn tần suất theo phiên (Phase 12: theo tài khoản) và theo IP, cửa sổ trượt, giữ trong bộ nhớ (Phase 7).
// Render gói miễn phí chạy một máy: khởi động lại thì đếm lại từ đầu, chấp nhận được với mục đích chống spam.
// Mức mặc định chỉnh bằng biến môi trường RATE_LIMIT_<LUỒNG>, dạng "mỗi phiên;mỗi IP", mỗi mức "số lần/giây":
//   RATE_LIMIT_CHAT="6/60,60/3600;40/60,400/3600"
// Tắt hẳn: RATE_LIMIT_ENABLED=false (vd chạy npm run do:chu-dau ở máy).

export interface Rule {
  max: number;
  windowSec: number;
}

export interface FlowRules {
  session: Rule[];
  ip: Rule[];
}

export const DEFAULT_RULES: Record<RateFlow, FlowRules> = {
  chat: { session: [{ max: 6, windowSec: 60 }, { max: 60, windowSec: 3600 }], ip: [{ max: 40, windowSec: 60 }, { max: 400, windowSec: 3600 }] },
  director: { session: [{ max: 8, windowSec: 60 }, { max: 80, windowSec: 3600 }], ip: [{ max: 60, windowSec: 60 }] },
  painting: { session: [{ max: 3, windowSec: 600 }, { max: 8, windowSec: 3600 }], ip: [{ max: 10, windowSec: 600 }] },
  tts: { session: [{ max: 12, windowSec: 60 }, { max: 90, windowSec: 3600 }], ip: [{ max: 60, windowSec: 60 }, { max: 450, windowSec: 3600 }] },
  // Phase 12. "session" ở đây là theo tài khoản (hoặc theo IP khi chưa đăng nhập).
  login: { session: [{ max: 10, windowSec: 600 }], ip: [{ max: 30, windowSec: 600 }, { max: 100, windowSec: 3600 }] },
  account: { session: [{ max: 10, windowSec: 600 }], ip: [{ max: 30, windowSec: 600 }] },
  history: { session: [{ max: 90, windowSec: 60 }, { max: 1200, windowSec: 3600 }], ip: [{ max: 300, windowSec: 60 }] },
  feedback: { session: [{ max: 5, windowSec: 600 }, { max: 20, windowSec: 86400 }], ip: [{ max: 10, windowSec: 600 }, { max: 40, windowSec: 86400 }] },
};

function parseRules(list: string): Rule[] | null {
  const rules: Rule[] = [];
  for (const part of list.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(part);
    if (!m) return null;
    const max = Number(m[1]);
    const windowSec = Number(m[2]);
    if (max < 1 || windowSec < 1) return null;
    rules.push({ max, windowSec });
  }
  return rules;
}

/** Đọc mức từ biến môi trường; sai định dạng thì dùng mức mặc định. */
export function rulesFor(flow: RateFlow, env: Record<string, string | undefined> = process.env): FlowRules {
  const raw = env[`RATE_LIMIT_${flow.toUpperCase()}`]?.trim();
  if (!raw) return DEFAULT_RULES[flow];
  const [s = "", i = ""] = raw.split(";");
  const session = parseRules(s);
  const ip = parseRules(i);
  return session && ip ? { session, ip } : DEFAULT_RULES[flow];
}

export function rateLimitEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return !/^(false|0|off|no)$/i.test(env.RATE_LIMIT_ENABLED?.trim() ?? "");
}

/** Bộ đếm cửa sổ trượt: mỗi khóa giữ mốc thời gian các lần đã cho qua. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private calls = 0;

  /**
   * Kiểm tra rồi ghi nhận một lần gọi nếu được phép. Vượt bất kỳ mức nào thì không ghi nhận và trả số giây phải chờ
   * (tới khi lần cũ nhất trong cửa sổ bị vượt trôi ra ngoài).
   */
  take(keys: { key: string; rules: Rule[] }[], now = Date.now()): { ok: true } | { ok: false; retryAfterSec: number } {
    if (++this.calls % 500 === 0) this.prune(now);
    let wait = 0;
    for (const { key, rules } of keys) {
      const list = this.hits.get(key) ?? [];
      for (const r of rules) {
        const from = now - r.windowSec * 1000;
        const inWindow = list.filter((t) => t > from);
        if (inWindow.length >= r.max) {
          const oldest = inWindow[inWindow.length - r.max];
          wait = Math.max(wait, oldest + r.windowSec * 1000 - now);
        }
      }
    }
    if (wait > 0) return { ok: false, retryAfterSec: Math.max(1, Math.ceil(wait / 1000)) };
    for (const { key, rules } of keys) {
      const longest = Math.max(...rules.map((r) => r.windowSec)) * 1000;
      const cap = Math.max(...rules.map((r) => r.max));
      const list = (this.hits.get(key) ?? []).filter((t) => t > now - longest);
      list.push(now);
      this.hits.set(key, list.slice(-cap));
    }
    return { ok: true };
  }

  /** Bỏ các khóa không còn lần gọi nào trong 24 giờ (mức dài nhất mặc định, góp ý Phase 12). */
  private prune(now: number): void {
    for (const [key, list] of this.hits) {
      if (!list.some((t) => t > now - 86400_000)) this.hits.delete(key);
    }
  }

  reset(): void {
    this.hits.clear();
  }
}

const g = globalThis as unknown as { __dvhkLimiter?: RateLimiter };
/** Một bộ đếm dùng chung cho cả tiến trình. */
export const limiter: RateLimiter = (g.__dvhkLimiter ??= new RateLimiter());
