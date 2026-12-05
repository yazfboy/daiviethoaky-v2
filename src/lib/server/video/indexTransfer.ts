import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseKeys } from "@/lib/server/keyPool";
import { buildVideoIndex, type BuildResult } from "@/lib/server/video/indexBuilder";
import { videoIndexPath, type VideoIndexFile } from "@/lib/server/video/videoIndex";

// ĐÓNG GÓI CHỈ MỤC VIDEO KHI DEPLOY LÊN RENDER (Phase 7).
// Ổ đĩa Render gói miễn phí bị xóa mỗi lần deploy / khởi động lại, nên chỉ mục được dựng ở bước build và nằm trong
// bản deploy. Để mỗi lần deploy không phải đọc lại toàn bộ kênh (khoảng 3.000 đơn vị quota), bước build lấy chỉ mục
// đang chạy từ bản app trước (GET /api/video-index, có mã bảo vệ) rồi chỉ cập nhật phần mới.
// Chỉ mục không bao giờ vào git (điều khoản YouTube API: dữ liệu giữ tối đa 30 ngày).

const DAY_MS = 86_400_000;
/** Chỉ mục mới hơn mốc này thì bước build không gọi YouTube API. */
export const FRESH_DAYS = 7;
/** Chỉ mục cũ hơn mốc này thì app tự cập nhật ở nền lúc khởi động (trước hạn 30 ngày). */
export const STALE_DAYS = 21;

/** Mã bảo vệ GET /api/video-index, suy ra từ khóa YouTube (không cần thêm khóa mới). null: chưa có khóa. */
export function indexTransferToken(env: Record<string, string | undefined> = process.env): string | null {
  const keys = parseKeys(env.YOUTUBE_API_KEYS);
  if (keys.length === 0) return null;
  return createHmac("sha256", keys.join(",")).update("dvhk-video-index-v1").digest("hex");
}

export function checkTransferToken(header: string | null, env: Record<string, string | undefined> = process.env): boolean {
  const expected = indexTransferToken(env);
  const got = header?.replace(/^Bearer\s+/i, "").trim() ?? "";
  if (!expected || got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export function readIndexFile(file = videoIndexPath()): VideoIndexFile | null {
  try {
    const data = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as VideoIndexFile;
    return Array.isArray(data.videos) ? data : null;
  } catch {
    return null;
  }
}

export function indexAgeDays(data: VideoIndexFile | null, now = Date.now()): number {
  const t = data ? Date.parse(data.builtAt) : NaN;
  return Number.isFinite(t) ? (now - t) / DAY_MS : Infinity;
}

function writeIndex(file: string, data: VideoIndexFile): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(data), "utf8");
  renameSync(`${file}.tmp`, file);
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Lấy chỉ mục đang chạy từ bản app trước. Chờ tối đa ~2 phút vì máy chủ có thể đang ngủ. */
export async function fetchLiveIndex(appUrl: string, token: string, fetchImpl: FetchLike = fetch, log = (_: string) => {}): Promise<VideoIndexFile | null> {
  const url = `${appUrl.replace(/\/+$/, "")}/api/video-index`;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(40_000) });
      if (res.ok) {
        const data = (await res.json()) as VideoIndexFile;
        if (Array.isArray(data?.videos)) return data;
        log("  bản app trước trả dữ liệu lạ, bỏ qua");
        return null;
      }
      // 401/404: bản app trước chưa có endpoint này hoặc khác khóa: không chờ thêm.
      if (res.status === 401 || res.status === 404) {
        log(`  bản app trước trả HTTP ${res.status}, bỏ qua`);
        return null;
      }
      log(`  bản app trước trả HTTP ${res.status} (lần ${attempt}), thử lại`);
    } catch (err) {
      log(`  chưa gọi được bản app trước (lần ${attempt}): ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 5_000));
  }
  return null;
}

export interface PrepareResult {
  source: "local" | "live" | "none";
  build: BuildResult | null;
  videos: number;
  ageDays: number;
  error?: string;
}

/**
 * Chuẩn bị chỉ mục cho bản deploy. Không bao giờ ném lỗi (build không được hỏng vì YouTube):
 * 1. Đã có file chỉ mục (vd dựng ở máy) thì dùng; không thì lấy từ bản app đang chạy (appUrl).
 * 2. Chỉ mục cũ hơn FRESH_DAYS ngày, hoặc chưa có: gọi YouTube Data API (cập nhật phần mới; chưa có thì đọc đủ kênh).
 * 3. Lỗi / hết quota: giữ phần đã có. Tệ nhất chỉ mục rỗng, khi đó video lùi về ảnh như trước Phase 4.
 */
export async function prepareIndexForDeploy(opts: {
  appUrl?: string;
  file?: string;
  fetchImpl?: FetchLike;
  log?: (s: string) => void;
  env?: Record<string, string | undefined>;
}): Promise<PrepareResult> {
  const log = opts.log ?? (() => {});
  const env = opts.env ?? process.env;
  const file = opts.file ?? videoIndexPath();
  let source: PrepareResult["source"] = "none";
  let data = readIndexFile(file);
  if (data) {
    source = "local";
    log(`Đã có chỉ mục ở ${file}: ${data.videos.length} video, dựng ${indexAgeDays(data).toFixed(1)} ngày trước`);
  } else {
    const token = indexTransferToken(env);
    if (opts.appUrl && token) {
      log(`Lấy chỉ mục từ bản app đang chạy: ${opts.appUrl}`);
      const live = await fetchLiveIndex(opts.appUrl, token, opts.fetchImpl, log);
      if (live) {
        writeIndex(file, live);
        data = live;
        source = "live";
        log(`  nhận ${live.videos.length} video, dựng ${indexAgeDays(live).toFixed(1)} ngày trước`);
      }
    }
  }

  let build: BuildResult | null = null;
  let error: string | undefined;
  const age = indexAgeDays(data);
  if (age < FRESH_DAYS && data && data.videos.length > 0) {
    log(`Chỉ mục còn mới (dưới ${FRESH_DAYS} ngày): không gọi YouTube API.`);
  } else if (parseKeys(env.YOUTUBE_API_KEYS).length === 0) {
    log("Chưa có YOUTUBE_API_KEYS: không dựng được chỉ mục, video sẽ lùi về ảnh tư liệu.");
  } else {
    try {
      log(data ? "Cập nhật chỉ mục bằng YouTube Data API (chế độ update)" : "Dựng chỉ mục lần đầu bằng YouTube Data API (đọc đủ kênh)");
      build = await buildVideoIndex({ mode: "update", file, log, fetchImpl: opts.fetchImpl, keys: parseKeys(env.YOUTUBE_API_KEYS) });
      log(`  xong: ${build.videos} video (thêm ${build.added}, làm mới ${build.refreshed}, bỏ ${build.removed}), quota ${build.units} đơn vị`);
    } catch (err) {
      error = (err as Error).message;
      log(`  LỖI khi dựng chỉ mục, giữ phần đã có: ${error}`);
    }
  }
  const final = readIndexFile(file);
  return { source, build, videos: final?.videos.length ?? 0, ageDays: indexAgeDays(final), error };
}

let refreshing = false;
/** Lúc khởi động: chỉ mục đóng gói đã cũ (≥ STALE_DAYS ngày) thì cập nhật ở nền, không chặn người dùng. */
export async function refreshStaleIndexInBackground(log = (s: string) => console.log(`[video-index] ${s}`)): Promise<void> {
  if (refreshing) return;
  const data = readIndexFile();
  if (indexAgeDays(data) < STALE_DAYS || parseKeys(process.env.YOUTUBE_API_KEYS).length === 0) return;
  refreshing = true;
  try {
    const r = await buildVideoIndex({ mode: "update", log: () => {} });
    log(`cập nhật nền: ${r.videos} video, quota ${r.units} đơn vị${r.stoppedByQuota ? ", dừng vì hết quota" : ""}`);
  } catch (err) {
    log(`cập nhật nền lỗi: ${(err as Error).message}`);
  } finally {
    refreshing = false;
  }
}
