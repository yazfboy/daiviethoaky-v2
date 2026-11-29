import "server-only";

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VideoClip } from "@/lib/media/types";
import { syllables } from "@/lib/media/videoText";
import type { VideoBrief } from "@/lib/videoProtocol";

// BỘ NHỚ ĐỆM KẾT QUẢ CẮT VIDEO (Phase 4): đề bài đã cắt rồi thì lần sau trả ngay, không gọi lại AI.
// Không phải kho clip soạn sẵn: chỉ ghi lại kết quả của những lần người dùng đã hỏi.
// Lưu trong bộ nhớ và ghi ra data/video-cuts.json (ghi không được, vd ổ chỉ đọc, thì chỉ giữ trong bộ nhớ).
// Kết quả có tên kênh, tiêu đề lấy từ YouTube API nên giữ tối đa 30 ngày; kết quả "không tìm được" giữ 12 giờ
// (chỉ mục có thể có thêm video mới).

export interface CacheEntry {
  at: number;
  clip: VideoClip | null;
  reason: string;
  /** Phiên bản chỉ mục lúc ghi (dùng cho kết quả "không tìm được": chỉ mục đổi thì tìm lại). */
  indexVersion?: string;
  /** Phiên bản luật kiểm định lúc ghi: luật đổi (vd thêm kiểm trọng tâm, kiểm dấu chú thích) thì kết quả cũ bỏ đi. */
  rules?: number;
}

export const POSITIVE_TTL_MS = 30 * 86_400_000;
export const NEGATIVE_TTL_MS = 12 * 3_600_000;
/** Tăng mỗi khi luật cắt / kiểm định đổi. 2: kiểm trọng tâm, chú thích đủ dấu. 3: trọng tâm do đạo diễn ghi (focus). 4: kiểm định ghi đúng thời kỳ (samePeriod). */
export const CACHE_RULES_VERSION = 4;

/**
 * Khóa đệm: nhân vật (giới hạn thời kỳ khác nhau) + mã chủ đề trong kho nếu câu hỏi khớp một chủ đề (ổn định dù mỗi lần
 * AI viết từ khóa hơi khác), nếu không thì đề bài đã chuẩn hóa.
 */
export function cacheKey(characterId: string, brief: VideoBrief): string {
  if (brief.topicId) return `${characterId}|topic:${brief.topicId}`;
  const norm = (s: string) => syllables(s).join(" ");
  return [characterId, norm(brief.query), [...brief.years].sort().join(","), brief.avoid.map(norm).sort().join(",")].join("|");
}

export class VideoCutCache {
  private readonly map = new Map<string, CacheEntry>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly file: string | null,
    private readonly now: () => number = Date.now,
  ) {
    if (!file) return;
    try {
      const data = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as { entries?: Record<string, CacheEntry> };
      for (const [k, v] of Object.entries(data.entries ?? {})) {
        if (v && typeof v.at === "number" && this.fresh(v)) this.map.set(k, v);
      }
    } catch {
      // chưa có file hoặc file hỏng: bắt đầu rỗng
    }
  }

  private fresh(e: CacheEntry): boolean {
    return e.rules === CACHE_RULES_VERSION && this.now() - e.at < (e.clip ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS);
  }

  get(key: string): CacheEntry | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (!this.fresh(e)) {
      this.map.delete(key);
      return undefined;
    }
    return e;
  }

  set(key: string, clip: VideoClip | null, reason: string, indexVersion?: string): void {
    this.map.set(key, { at: this.now(), clip, reason, rules: CACHE_RULES_VERSION, ...(indexVersion !== undefined ? { indexVersion } : {}) });
    this.scheduleSave();
  }

  get size(): number {
    return this.map.size;
  }

  private scheduleSave(): void {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.save();
    }, 1_000);
    this.timer.unref?.();
  }

  /** Ghi ra đĩa (ghi file tạm rồi đổi tên để không hỏng file khi đang ghi). */
  save(): void {
    if (!this.file) return;
    try {
      mkdirSync(/*turbopackIgnore: true*/ path.dirname(this.file), { recursive: true });
      const entries: Record<string, CacheEntry> = {};
      for (const [k, v] of this.map) if (this.fresh(v)) entries[k] = v;
      const tmp = `${this.file}.tmp`;
      writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify({ version: 1, savedAt: new Date(this.now()).toISOString(), entries }), "utf8");
      renameSync(/*turbopackIgnore: true*/ tmp, this.file);
    } catch {
      // không ghi được (ổ chỉ đọc...): vẫn dùng bộ nhớ trong tiến trình
    }
  }
}

const globalForCache = globalThis as unknown as { __dvhkVideoCache?: VideoCutCache };

export function videoCachePath(): string {
  return process.env.VIDEO_CACHE_PATH?.trim() || path.join(process.cwd(), "data", "video-cuts.json");
}

export function getVideoCache(): VideoCutCache {
  globalForCache.__dvhkVideoCache ??= new VideoCutCache(videoCachePath());
  return globalForCache.__dvhkVideoCache;
}
