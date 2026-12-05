import "server-only";

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isValidPaintingId } from "@/lib/media/painting";
import type { PaintingRef } from "@/lib/media/types";
import { syllables } from "@/lib/media/videoText";
import { normalizeSubjectKey, type PaintingBrief } from "@/lib/paintingProtocol";

// LƯU TRỮ & BỘ NHỚ ĐỆM TRANH AI (Phase 5).
// - File ảnh lưu ở data/paintings/<id>.jpg (hoặc .png/.webp) trên đĩa phía server, phục vụ qua GET /api/paintings/[id].
// - Chỉ mục & bộ nhớ đệm lưu ở data/paintings/index.json (ghi nguyên tử .tmp → rename).
// - Hạn giữ: 30 ngày cho tranh đạt, 6 giờ cho kết quả trượt kiểm định (tránh gọi vẽ lặp lại vô ích).
// - Giới hạn dung lượng: tối đa 100 MB hoặc 300 tranh (ngưỡng nào tới trước), tự dọn theo LRU (lâu không truy cập nhất).

export const PAINTING_POSITIVE_TTL_MS = 30 * 86_400_000;
export const PAINTING_NEGATIVE_TTL_MS = 60_000;
export const PAINTING_MAX_BYTES = 100 * 1024 * 1024;
export const PAINTING_MAX_FILES = 300;
/** Tăng mỗi khi đổi phong cách/luật kiểm tranh để bỏ bộ nhớ đệm cũ. */
export const PAINTING_RULES_VERSION = 3;

export interface StoredPaintingEntry {
  at: number;
  lastAccess: number;
  painting: PaintingRef | null;
  mime?: string;
  file?: string;
  sizeBytes?: number;
  reason: string;
  rules: number;
}

interface IndexFile {
  version: 1;
  savedAt: string;
  entries: Record<string, StoredPaintingEntry>;
}

/**
 * Khóa đệm ổn định theo nhân vật + chủ đề chuẩn hóa (subjectKey).
 * Hỏi lại cùng chủ đề dù khác cách diễn đạt → đạo diễn ra cùng subjectKey → dùng lại tranh cũ ngay, không vẽ lại.
 */
export function paintingCacheKey(characterId: string, brief: PaintingBrief): string {
  const key = normalizeSubjectKey(brief.subjectKey) || syllables(brief.scene).slice(0, 8).join("-");
  return `${characterId}|subject:${key}`;
}

export function extFromMime(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  return "jpg";
}

export function mimeFromExt(ext: string): string {
  const e = ext.toLowerCase().replace(/^\./, "");
  if (e === "png") return "image/png";
  if (e === "webp") return "image/webp";
  return "image/jpeg";
}

export class PaintingStore {
  private readonly entries = new Map<string, StoredPaintingEntry>();
  private readonly byId = new Map<string, { key: string; entry: StoredPaintingEntry }>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly dir: string | null,
    private readonly now: () => number = Date.now,
    private readonly limits: { maxBytes?: number; maxFiles?: number } = {},
  ) {
    if (!dir) return;
    const indexPath = path.join(dir, "index.json");
    try {
      const data = JSON.parse(readFileSync(/*turbopackIgnore: true*/ indexPath, "utf8")) as Partial<IndexFile>;
      for (const [k, v] of Object.entries(data.entries ?? {})) {
        if (!v || typeof v.at !== "number") continue;
        if (!this.fresh(v)) continue;
        if (v.painting && v.file && !existsSync(/*turbopackIgnore: true*/ path.join(dir, v.file))) continue;
        this.entries.set(k, v);
        if (v.painting) this.byId.set(v.painting.id, { key: k, entry: v });
      }
    } catch {
      // chưa có chỉ mục hoặc file hỏng: bắt đầu rỗng
    }
  }

  private get maxBytes(): number {
    return this.limits.maxBytes ?? PAINTING_MAX_BYTES;
  }

  private get maxFiles(): number {
    return this.limits.maxFiles ?? PAINTING_MAX_FILES;
  }

  private fresh(e: StoredPaintingEntry): boolean {
    if (e.rules !== PAINTING_RULES_VERSION) return false;
    const ttl = e.painting ? PAINTING_POSITIVE_TTL_MS : PAINTING_NEGATIVE_TTL_MS;
    return this.now() - e.at < ttl;
  }

  get(key: string): StoredPaintingEntry | undefined {
    const e = this.entries.get(key);
    if (!e) return undefined;
    if (!this.fresh(e)) {
      this.removeEntry(key, e);
      return undefined;
    }
    // Tranh có file trên đĩa: chắc chắn file vẫn còn trước khi báo trúng đệm.
    if (e.painting && this.dir && e.file && !existsSync(/*turbopackIgnore: true*/ path.join(this.dir, e.file))) {
      this.removeEntry(key, e);
      return undefined;
    }
    e.lastAccess = this.now();
    this.scheduleSave();
    return e;
  }

  /** Lưu tranh mới ra đĩa và cập nhật chỉ mục, tự dọn LRU nếu vượt hạn mức dung lượng / số file. */
  putPainting(key: string, caption: string, bytes: Buffer, mime: string, reason: string): PaintingRef {
    const prev = this.entries.get(key);
    if (prev) this.removeEntry(key, prev);

    const id = createHash("sha256").update(`${key}|${this.now()}|${bytes.length}`).digest("hex").slice(0, 24);
    const ext = extFromMime(mime);
    const file = `${id}.${ext}`;
    const painting: PaintingRef = { kind: "painting", id, caption };

    if (this.dir) {
      mkdirSync(/*turbopackIgnore: true*/ this.dir, { recursive: true });
      const target = path.join(this.dir, file);
      const tmp = `${target}.tmp`;
      writeFileSync(/*turbopackIgnore: true*/ tmp, bytes);
      renameSync(/*turbopackIgnore: true*/ tmp, target);
    }

    const t = this.now();
    const entry: StoredPaintingEntry = {
      at: t,
      lastAccess: t,
      painting,
      mime,
      file,
      sizeBytes: bytes.length,
      reason,
      rules: PAINTING_RULES_VERSION,
    };
    this.entries.set(key, entry);
    this.byId.set(id, { key, entry });
    this.evictIfNeeded();
    this.save();
    return painting;
  }

  /** Ghi nhớ kết quả trượt kiểm định trong thời gian ngắn để tránh vẽ lặp lại vô ích. */
  putNegative(key: string, reason: string): void {
    const prev = this.entries.get(key);
    if (prev?.painting) return; // không ghi đè tranh đã đạt bằng kết quả lỗi
    const t = this.now();
    this.entries.set(key, { at: t, lastAccess: t, painting: null, reason, rules: PAINTING_RULES_VERSION });
    this.scheduleSave();
  }

  /**
   * Tranh còn file trên đĩa không (không đọc bytes). Dùng cho POST /api/paintings/check: trình duyệt hỏi trước khi
   * hiện tranh của lượt cũ, vì ổ đĩa Render gói miễn phí bị xóa mỗi lần khởi động lại (Phase 7).
   */
  hasImage(id: string): boolean {
    const dir = this.dir;
    if (!isValidPaintingId(id) || !dir) return false;
    const hit = this.byId.get(id);
    if (hit?.entry.file && this.fresh(hit.entry)) {
      return existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, hit.entry.file));
    }
    return ["jpg", "webp", "png"].some((ext) => existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, `${id}.${ext}`)));
  }

  /** Đọc bytes của tranh theo mã id để phục vụ qua GET /api/paintings/[id]. */
  readImage(id: string): { bytes: Buffer; mime: string } | null {
    if (!isValidPaintingId(id) || !this.dir) return null;
    const hit = this.byId.get(id);
    if (hit) {
      if (!this.fresh(hit.entry)) {
        this.removeEntry(hit.key, hit.entry);
        return null;
      }
      if (hit.entry.file) {
        const full = path.join(this.dir, hit.entry.file);
        try {
          const bytes = readFileSync(/*turbopackIgnore: true*/ full);
          hit.entry.lastAccess = this.now();
          this.scheduleSave();
          return { bytes, mime: hit.entry.mime || mimeFromExt(path.extname(hit.entry.file)) };
        } catch {
          this.removeEntry(hit.key, hit.entry);
          return null;
        }
      }
    }
    // Dự phòng khi server vừa khởi động lại hoặc tranh nằm trong lịch sử cũ nhưng còn file trên đĩa.
    for (const ext of ["jpg", "webp", "png"]) {
      const full = path.join(/*turbopackIgnore: true*/ this.dir, `${id}.${ext}`);
      if (existsSync(/*turbopackIgnore: true*/ full)) {
        try {
          return { bytes: readFileSync(/*turbopackIgnore: true*/ full), mime: mimeFromExt(ext) };
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  get size(): number {
    return this.entries.size;
  }

  get fileCount(): number {
    return this.byId.size;
  }

  totalBytes(): number {
    let sum = 0;
    for (const { entry } of this.byId.values()) sum += entry.sizeBytes ?? 0;
    return sum;
  }

  private removeEntry(key: string, entry: StoredPaintingEntry): void {
    this.entries.delete(key);
    if (entry.painting) this.byId.delete(entry.painting.id);
    if (this.dir && entry.file) {
      try {
        rmSync(/*turbopackIgnore: true*/ path.join(this.dir, entry.file), { force: true });
      } catch {
        // bỏ qua lỗi xóa file
      }
    }
  }

  /** Xóa mục hết hạn trước, sau đó xóa theo LRU tới khi nằm trong giới hạn dung lượng và số file. */
  private evictIfNeeded(): void {
    for (const [k, e] of [...this.entries.entries()]) {
      if (!this.fresh(e)) this.removeEntry(k, e);
    }
    let total = this.totalBytes();
    let count = this.byId.size;
    if (total <= this.maxBytes && count <= this.maxFiles) return;

    const positives = [...this.byId.values()].sort((a, b) => a.entry.lastAccess - b.entry.lastAccess);
    for (const item of positives) {
      if (total <= this.maxBytes && count <= this.maxFiles) break;
      total -= item.entry.sizeBytes ?? 0;
      count--;
      this.removeEntry(item.key, item.entry);
    }
  }

  private scheduleSave(): void {
    if (!this.dir || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.save();
    }, 1_000);
    this.timer.unref?.();
  }

  save(): void {
    if (!this.dir) return;
    try {
      mkdirSync(/*turbopackIgnore: true*/ this.dir, { recursive: true });
      const entries: Record<string, StoredPaintingEntry> = {};
      for (const [k, v] of this.entries) if (this.fresh(v)) entries[k] = v;
      const indexPath = path.join(this.dir, "index.json");
      const tmp = `${indexPath}.tmp`;
      const body: IndexFile = { version: 1, savedAt: new Date(this.now()).toISOString(), entries };
      writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(body, null, 2), "utf8");
      renameSync(/*turbopackIgnore: true*/ tmp, indexPath);
    } catch {
      // ổ chỉ đọc: giữ nguyên trong bộ nhớ
    }
  }
}

const globalForStore = globalThis as unknown as { __dvhkPaintingStore?: PaintingStore };

export function paintingStoreDir(): string {
  return process.env.PAINTING_STORE_DIR?.trim() || path.join(process.cwd(), "data", "paintings");
}

export function getPaintingStore(): PaintingStore {
  globalForStore.__dvhkPaintingStore ??= new PaintingStore(paintingStoreDir());
  return globalForStore.__dvhkPaintingStore;
}
