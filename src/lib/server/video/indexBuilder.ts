import "server-only";

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import sourcesFile from "@/lib/media/video-sources.json";
import { looksHistorical, parseIsoDuration } from "@/lib/media/videoText";
import { parseKeys } from "@/lib/server/keyPool";
import { RETENTION_DAYS, videoIndexPath, type IndexedSource, type IndexedVideo, type VideoIndexFile } from "@/lib/server/video/videoIndex";

// DỰNG CHỈ MỤC VIDEO (npm run video:index). Chạy tay hoặc theo lịch, không chạy lúc người dùng hỏi.
// - update (mặc định, cần YOUTUBE_API_KEYS): đọc danh sách video tải lên của từng kênh chính chủ, mới nhất trước,
//   dừng khi gặp video đã có trong chỉ mục (lần đầu thì đọc tối đa maxPages trang). playlistItems/videos/channels
//   chỉ tốn 1 đơn vị quota mỗi lần gọi (50 video); KHÔNG dùng lệnh tìm kiếm (100 đơn vị).
//   Mục sắp quá 30 ngày được lấy lại thông tin (điều khoản YouTube API: dữ liệu giữ tối đa 30 ngày); video đã gỡ
//   hoặc chuyển riêng tư thì bỏ.
// - full: như update nhưng đọc lại đủ maxPages trang của mọi kênh.
// - rss (không cần khóa): thêm video mới từ RSS của kênh (15 video mới nhất mỗi kênh), chưa biết thời lượng.
// - seed (không cần khóa, để phát triển/kiểm thử): thêm các mã trong VIDEO_INDEX_SEED qua oEmbed.

const API = "https://www.googleapis.com/youtube/v3";
const UA = "DaiVietHoaKy-videoindex/0.4 (educational prototype)";
const DAY_MS = 86_400_000;
/** Mục cũ hơn mốc này (ngày) thì lấy lại thông tin trước khi quá hạn 30 ngày. */
const REFRESH_AFTER_DAYS = RETENTION_DAYS - 7;
const MAX_DESCRIPTION = 800;

export type BuildMode = "update" | "full" | "rss" | "seed";

interface SourceConfig {
  handle: string;
  name: string;
  channelId?: string;
  maxPages?: number;
}

export class QuotaExceeded extends Error {}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Gọi YouTube Data API, xoay khóa khi một khóa hết hạn mức; đếm số đơn vị quota đã dùng. */
export class YtClient {
  units = 0;
  private cursor = 0;

  constructor(
    private readonly keys: string[],
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  async get(endpoint: "channels" | "playlistItems" | "videos", params: Record<string, string>): Promise<Record<string, unknown> | null> {
    for (let i = 0; i < this.keys.length; i++) {
      const key = this.keys[(this.cursor + i) % this.keys.length];
      const url = `${API}/${endpoint}?${new URLSearchParams({ ...params, key })}`;
      const res = await this.fetchImpl(url, { headers: { "User-Agent": UA } });
      this.units += 1;
      if (res.ok) {
        this.cursor = (this.cursor + i) % this.keys.length;
        return (await res.json()) as Record<string, unknown>;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[]; message?: string } };
      const reason = body.error?.errors?.[0]?.reason ?? "";
      if (res.status === 404 || reason === "playlistNotFound" || reason === "channelNotFound") return null;
      // Khóa hết hạn mức / bị chặn / sai: thử khóa kế.
      if (res.status === 403 || res.status === 401 || (res.status === 400 && /key/i.test(reason))) continue;
      throw new Error(`YouTube API ${endpoint} HTTP ${res.status} ${reason} ${body.error?.message ?? ""}`.trim());
    }
    throw new QuotaExceeded("Mọi khóa YouTube Data API đều hết hạn mức hoặc bị từ chối");
  }
}

interface RawItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
}

function clip(s: unknown, max: number): string {
  return typeof s === "string" ? s.slice(0, max) : "";
}

/** Đọc danh sách video tải lên của kênh (mới nhất trước). Dừng khi gặp video đã có (nếu stopAtKnown). */
export async function fetchUploads(
  yt: YtClient,
  playlistId: string,
  opts: { maxPages: number; known: Set<string>; stopAtKnown: boolean },
): Promise<RawItem[]> {
  const out: RawItem[] = [];
  let pageToken = "";
  for (let page = 0; page < opts.maxPages; page++) {
    const data = await yt.get("playlistItems", {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    if (!data) break;
    const items = (data.items as { snippet?: Record<string, unknown>; contentDetails?: Record<string, unknown> }[]) ?? [];
    let sawKnown = false;
    for (const it of items) {
      const id = (it.contentDetails?.videoId ?? (it.snippet?.resourceId as { videoId?: string } | undefined)?.videoId) as string | undefined;
      if (!id) continue;
      if (opts.known.has(id)) sawKnown = true;
      const title = clip(it.snippet?.title, 300);
      if (title === "Private video" || title === "Deleted video") continue;
      out.push({
        id,
        title,
        description: clip(it.snippet?.description, MAX_DESCRIPTION),
        publishedAt: clip(it.contentDetails?.videoPublishedAt ?? it.snippet?.publishedAt, 40),
      });
    }
    pageToken = typeof data.nextPageToken === "string" ? data.nextPageToken : "";
    if (!pageToken || (opts.stopAtKnown && sawKnown)) break;
  }
  return out;
}

interface Details {
  durationSec: number | null;
  embeddable: boolean;
  publicOk: boolean;
  live: boolean;
  blockedInVN: boolean;
}

/** Thời lượng, quyền nhúng, trạng thái công khai của tối đa 50 video mỗi lần gọi (1 đơn vị). */
export async function fetchDetails(yt: YtClient, ids: string[]): Promise<Map<string, Details>> {
  const out = new Map<string, Details>();
  for (let i = 0; i < ids.length; i += 50) {
    const data = await yt.get("videos", { part: "contentDetails,status,snippet", id: ids.slice(i, i + 50).join(","), maxResults: "50" });
    const items = (data?.items as Record<string, Record<string, unknown>>[]) ?? [];
    for (const it of items) {
      const status = it.status ?? {};
      const cd = it.contentDetails ?? {};
      const blocked = ((cd.regionRestriction as { blocked?: string[]; allowed?: string[] } | undefined) ?? {});
      out.set(String(it.id), {
        durationSec: parseIsoDuration(cd.duration),
        embeddable: status.embeddable !== false,
        publicOk: status.privacyStatus === "public" && (status.uploadStatus === undefined || status.uploadStatus === "processed"),
        live: (it.snippet?.liveBroadcastContent ?? "none") !== "none",
        blockedInVN: !!blocked.blocked?.includes("VN") || (!!blocked.allowed && !blocked.allowed.includes("VN")),
      });
    }
  }
  return out;
}

/** RSS công khai của kênh (không cần khóa, 15 video mới nhất). */
export async function fetchRss(channelId: string, fetchImpl: FetchLike = fetch): Promise<RawItem[]> {
  const res = await fetchImpl(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return [];
  const xml = await res.text();
  const decode = (s: string) =>
    s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const out: RawItem[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const id = e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
    if (!id) continue;
    out.push({
      id,
      title: decode(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").slice(0, 300),
      description: decode(e.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? "").slice(0, MAX_DESCRIPTION),
      publishedAt: e.match(/<published>([^<]+)<\/published>/)?.[1] ?? "",
    });
  }
  return out;
}

function readExisting(file: string): VideoIndexFile | null {
  try {
    const data = JSON.parse(readFileSync(file, "utf8")) as VideoIndexFile;
    return Array.isArray(data.videos) ? data : null;
  } catch {
    return null;
  }
}

function writeAtomic(file: string, data: VideoIndexFile): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), "utf8");
  renameSync(tmp, file);
}

export interface BuildResult {
  file: string;
  videos: number;
  added: number;
  refreshed: number;
  removed: number;
  units: number;
  stoppedByQuota: boolean;
}

export async function buildVideoIndex(opts: {
  mode: BuildMode;
  log?: (s: string) => void;
  keys?: string[];
  seedIds?: string[];
  file?: string;
  fetchImpl?: FetchLike;
  now?: number;
}): Promise<BuildResult> {
  const log = opts.log ?? (() => {});
  const file = opts.file ?? videoIndexPath();
  const now = opts.now ?? Date.now();
  const nowIso = new Date(now).toISOString();
  const fetchImpl = opts.fetchImpl ?? fetch;
  const existing = readExisting(file);
  const byId = new Map<string, IndexedVideo>((existing?.videos ?? []).map((v) => [v.id, v]));
  const sources = new Map<string, IndexedSource>((existing?.sources ?? []).map((s) => [s.handle, s]));
  const configs = (sourcesFile as { channels: SourceConfig[] }).channels;
  let added = 0;
  let refreshed = 0;
  let removed = 0;
  let stoppedByQuota = false;

  const keys = opts.keys ?? parseKeys(process.env.YOUTUBE_API_KEYS);
  const yt = new YtClient(keys, fetchImpl);

  if (opts.mode === "seed") {
    for (const id of opts.seedIds ?? []) {
      const res = await fetchImpl(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
        { headers: { "User-Agent": UA } },
      );
      if (!res.ok) {
        log(`  bỏ ${id}: oEmbed HTTP ${res.status}`);
        continue;
      }
      const o = (await res.json()) as { title?: string; author_name?: string };
      if (!byId.has(id)) added++;
      byId.set(id, {
        id,
        channelId: "",
        channel: clip(o.author_name, 120),
        title: clip(o.title, 300),
        description: "",
        publishedAt: "",
        durationSec: null,
        embeddable: true,
        fetchedAt: nowIso,
      });
      log(`  + ${id} · ${o.author_name} · ${o.title}`);
    }
  } else if (opts.mode === "rss") {
    for (const cfg of configs) {
      const channelId = cfg.channelId ?? sources.get(cfg.handle)?.channelId;
      if (!channelId) {
        log(`  ${cfg.name}: chưa biết channelId (chạy chế độ update một lần với khóa để lấy)`);
        continue;
      }
      const items = await fetchRss(channelId, fetchImpl);
      let n = 0;
      for (const it of items) {
        const known = byId.get(it.id);
        if (known) {
          // Video vẫn còn trên RSS: làm mới thông tin (tính lại hạn 30 ngày).
          byId.set(it.id, { ...known, title: it.title, description: it.description, fetchedAt: nowIso });
          refreshed++;
          continue;
        }
        if (!looksHistorical(it.title, it.description)) continue;
        byId.set(it.id, { ...it, channelId, channel: cfg.name, durationSec: null, embeddable: null, fetchedAt: nowIso });
        n++;
      }
      added += n;
      log(`  ${cfg.name}: RSS ${items.length} video, thêm ${n}`);
    }
  } else {
    if (keys.length === 0) throw new Error("Thiếu YOUTUBE_API_KEYS trong .env (khóa YouTube Data API v3)");
    try {
      for (const cfg of configs) {
        let src = sources.get(cfg.handle);
        if (!src) {
          let channelId = cfg.channelId;
          let name = cfg.name;
          if (!channelId) {
            const data = await yt.get("channels", { part: "id,snippet", forHandle: cfg.handle });
            const item = (data?.items as { id?: string; snippet?: { title?: string } }[] | undefined)?.[0];
            channelId = item?.id;
            name = item?.snippet?.title || name;
          }
          if (!channelId) {
            log(`  ${cfg.handle}: không tìm thấy kênh`);
            continue;
          }
          // Danh sách video tải lên của kênh có mã "UU" + phần sau "UC" của mã kênh.
          src = { handle: cfg.handle, name, channelId, uploadsPlaylistId: `UU${channelId.slice(2)}` };
          sources.set(cfg.handle, src);
        }
        const known = new Set([...byId.values()].filter((v) => v.channelId === src.channelId).map((v) => v.id));
        const fresh = opts.mode === "full" || known.size === 0;
        const items = await fetchUploads(yt, src.uploadsPlaylistId ?? `UU${src.channelId.slice(2)}`, {
          maxPages: fresh ? (cfg.maxPages ?? 100) : 10,
          known,
          stopAtKnown: !fresh,
        });
        const candidates = items.filter((it) => !byId.has(it.id) && looksHistorical(it.title, it.description));
        const details = await fetchDetails(yt, candidates.map((c) => c.id));
        let n = 0;
        for (const it of candidates) {
          const d = details.get(it.id);
          if (!d || !d.publicOk || d.live || d.blockedInVN) continue;
          // Biết thời lượng rồi mới xét được luật video ngắn (tin ngắn phải có tên lịch sử trong tiêu đề).
          if (!looksHistorical(it.title, it.description, d.durationSec)) continue;
          byId.set(it.id, {
            ...it,
            channelId: src.channelId,
            channel: src.name,
            durationSec: d.durationSec,
            embeddable: d.embeddable,
            fetchedAt: nowIso,
          });
          n++;
        }
        added += n;
        log(`  ${src.name}: đọc ${items.length} video, ${candidates.length} có dấu hiệu lịch sử, thêm ${n} · đã dùng ${yt.units} đơn vị`);
      }

      // Làm mới mục sắp quá hạn 30 ngày (và mục thêm qua RSS/seed chưa có thời lượng).
      const stale = [...byId.values()].filter(
        (v) => v.durationSec === null || now - Date.parse(v.fetchedAt) > REFRESH_AFTER_DAYS * DAY_MS,
      );
      if (stale.length) {
        const details = await fetchDetails(yt, stale.map((v) => v.id));
        for (const v of stale) {
          const d = details.get(v.id);
          if (!d || !d.publicOk || d.live || d.blockedInVN) {
            byId.delete(v.id);
            removed++;
            continue;
          }
          byId.set(v.id, { ...v, durationSec: d.durationSec, embeddable: d.embeddable, fetchedAt: nowIso });
          refreshed++;
        }
        log(`  làm mới ${refreshed} mục, bỏ ${removed} mục (đã gỡ / riêng tư / chặn ở Việt Nam)`);
      }
    } catch (err) {
      if (!(err instanceof QuotaExceeded)) throw err;
      stoppedByQuota = true;
      log(`  DỪNG: ${err.message}. Phần đã đọc vẫn được lưu; chạy lại sau khi hạn mức đặt lại (0 giờ giờ Thái Bình Dương).`);
    }
  }

  // Chế độ không khóa (rss, seed): làm mới mục sắp quá hạn 30 ngày qua oEmbed (không tốn quota, không cần khóa).
  // Còn và cho nhúng → làm mới; còn nhưng chặn nhúng → làm mới, đánh dấu không cho nhúng; đã gỡ / riêng tư → bỏ.
  if (opts.mode === "rss" || opts.mode === "seed") {
    let ok = 0;
    let gone = 0;
    for (const v of [...byId.values()]) {
      if (now - Date.parse(v.fetchedAt) <= REFRESH_AFTER_DAYS * DAY_MS) continue;
      const res = await fetchImpl(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${v.id}`)}`,
        { headers: { "User-Agent": UA } },
      ).catch(() => null);
      if (!res) continue; // lỗi mạng: để lần sau
      if (res.status === 400 || res.status === 404) {
        byId.delete(v.id);
        gone++;
        continue;
      }
      if (!res.ok && res.status !== 401 && res.status !== 403) continue;
      const o = res.ok ? ((await res.json().catch(() => ({}))) as { title?: string }) : {};
      byId.set(v.id, { ...v, title: o.title ? clip(o.title, 300) : v.title, embeddable: res.ok, fetchedAt: nowIso });
      ok++;
    }
    refreshed += ok;
    removed += gone;
    if (ok || gone) log(`  oEmbed: làm mới ${ok} mục, bỏ ${gone} mục đã gỡ / riêng tư`);
  }

  // Bỏ mục quá hạn 30 ngày chưa được làm mới (điều khoản YouTube API).
  for (const [id, v] of byId) {
    if (now - Date.parse(v.fetchedAt) > RETENTION_DAYS * DAY_MS) {
      byId.delete(id);
      removed++;
    }
  }

  const data: VideoIndexFile = { version: 1, builtAt: nowIso, sources: [...sources.values()], videos: [...byId.values()] };
  writeAtomic(file, data);
  return { file, videos: data.videos.length, added, refreshed, removed, units: yt.units, stoppedByQuota };
}
