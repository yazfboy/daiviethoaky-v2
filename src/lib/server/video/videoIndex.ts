import "server-only";

import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { Bm25, expandAliases, foldVi, hasPhrase, syllables } from "@/lib/media/videoText";
import type { VideoBrief } from "@/lib/videoProtocol";

// CHỈ MỤC VIDEO CỦA CÁC KÊNH CHÍNH CHỦ (Phase 4).
// File data/video-index.json do `npm run video:index` dựng bằng YouTube Data API (đọc danh sách video của kênh,
// rẻ quota) và RSS của kênh. Lúc người dùng hỏi chỉ tìm trong file này: không gọi YouTube, không tốn quota.
// Điều khoản YouTube API: dữ liệu lấy từ API giữ tối đa 30 ngày. Mục quá hạn bị bỏ qua lúc đọc
// (lệnh dựng chỉ mục làm mới lại các mục này).

export interface IndexedVideo {
  /** Mã video YouTube. */
  id: string;
  channelId: string;
  channel: string;
  title: string;
  description: string;
  publishedAt: string;
  /** null: chưa biết (video thêm qua RSS, chưa lấy chi tiết). */
  durationSec: number | null;
  /** null: chưa biết. */
  embeddable: boolean | null;
  /** Lúc lấy dữ liệu từ YouTube (ISO). */
  fetchedAt: string;
}

export interface IndexedSource {
  handle: string;
  name: string;
  channelId: string;
  uploadsPlaylistId?: string;
}

export interface VideoIndexFile {
  version: 1;
  builtAt: string;
  sources: IndexedSource[];
  videos: IndexedVideo[];
}

export const RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;

export function videoIndexPath(): string {
  return process.env.VIDEO_INDEX_PATH?.trim() || path.join(process.cwd(), "data", "video-index.json");
}

export interface VideoCandidate {
  video: IndexedVideo;
  score: number;
}

/** Hệ số theo thời lượng: video quá ngắn (Shorts) hoặc quá dài (phát trực tiếp) bị loại; dài vừa được ưu tiên. */
export function durationFactor(sec: number | null): number {
  if (sec === null) return 0.9;
  if (sec < 60) return 0;
  if (sec < 120) return 0.7;
  if (sec <= 25 * 60) return 1;
  if (sec <= 45 * 60) return 0.85;
  if (sec <= 90 * 60) return 0.6;
  return 0;
}

export class VideoIndex {
  readonly videos: IndexedVideo[];
  private readonly bm25: Bm25;
  /** Âm tiết đã bỏ dấu của tiêu đề + mô tả, để so cụm từ (năm, từ khóa cần tránh). */
  private readonly folded: string[];

  /**
   * @param version định danh lần dựng chỉ mục (thời điểm sửa file): kết quả "không tìm được" trong bộ nhớ đệm chỉ
   * còn hiệu lực với đúng phiên bản chỉ mục đã tạo ra nó.
   */
  constructor(
    videos: IndexedVideo[],
    now: number = Date.now(),
    readonly version: string = "",
  ) {
    const cutoff = now - RETENTION_DAYS * DAY_MS;
    this.videos = videos.filter((v) => {
      const t = Date.parse(v.fetchedAt);
      return Number.isFinite(t) && t >= cutoff && durationFactor(v.durationSec) > 0;
    });
    this.bm25 = new Bm25(this.videos.map((v) => ({ title: v.title, text: v.description })));
    this.folded = this.videos.map((v) => syllables(`${v.title} ${v.description}`).join(" "));
  }

  get size(): number {
    return this.videos.length;
  }

  /**
   * Video ứng viên cho đề bài, điểm cao trước. Chỉ nhận video khớp ít nhất một cặp âm tiết liền nhau (cụm tên riêng,
   * vd "Rạch Gầm"): khớp từ đơn sau khi bỏ dấu dễ nhầm ("trận"/"Trần", "đánh"/"danh"). Có từ khóa cần tránh thì
   * bị hạ điểm mạnh; có đúng năm thì được cộng.
   */
  search(brief: VideoBrief, opts: { limit?: number; exclude?: Set<string> } = {}): VideoCandidate[] {
    const limit = opts.limit ?? 5;
    const hits = this.bm25.score(`${expandAliases(brief.query)} ${brief.years.join(" ")}`);
    const years = brief.years.map((y) => foldVi(y));
    const out: VideoCandidate[] = [];
    for (const [i, hit] of hits) {
      if (hit.pairs < 1) continue;
      const v = this.videos[i];
      if (opts.exclude?.has(v.id)) continue;
      let score = hit.score * durationFactor(v.durationSec);
      if (v.embeddable === false) score *= 0.8;
      const text = this.folded[i];
      if (years.some((y) => ` ${text} `.includes(` ${y} `))) score *= 1.4;
      if (brief.avoid.some((a) => hasPhrase(text, a))) score *= 0.15;
      if (score > 0) out.push({ video: v, score });
    }
    out.sort((a, b) => b.score - a.score);
    if (out.length === 0) return out;
    // Bỏ các ứng viên quá yếu so với ứng viên tốt nhất.
    const best = out[0].score;
    return out.filter((c) => c.score >= best * 0.35).slice(0, limit);
  }

  get(id: string): IndexedVideo | undefined {
    return this.videos.find((v) => v.id === id);
  }
}

const globalForIndex = globalThis as unknown as {
  __dvhkVideoIndex?: { path: string; mtimeMs: number; index: VideoIndex };
};

/** Chỉ mục đang có trên đĩa (đọc lại khi file đổi); chưa dựng hoặc file hỏng thì null. */
export function getVideoIndex(): VideoIndex | null {
  const p = videoIndexPath();
  let mtimeMs: number;
  try {
    // Dữ liệu sinh lúc chạy (data/), không đóng gói cùng code: báo Turbopack đừng lần theo đường dẫn này.
    mtimeMs = statSync(/*turbopackIgnore: true*/ p).mtimeMs;
  } catch {
    return null;
  }
  const cached = globalForIndex.__dvhkVideoIndex;
  if (cached && cached.path === p && cached.mtimeMs === mtimeMs) return cached.index;
  try {
    const data = JSON.parse(readFileSync(/*turbopackIgnore: true*/ p, "utf8")) as Partial<VideoIndexFile>;
    const index = new VideoIndex(Array.isArray(data.videos) ? data.videos : [], Date.now(), String(mtimeMs));
    globalForIndex.__dvhkVideoIndex = { path: p, mtimeMs, index };
    return index;
  } catch {
    return null;
  }
}
