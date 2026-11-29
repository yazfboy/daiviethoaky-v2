import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildVideoIndex, fetchRss, fetchUploads, QuotaExceeded, YtClient } from "@/lib/server/video/indexBuilder";
import type { VideoIndexFile } from "@/lib/server/video/videoIndex";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const quota = () => json(403, { error: { errors: [{ reason: "quotaExceeded" }], message: "quota" } });

describe("gọi YouTube Data API", () => {
  it("khóa hết hạn mức thì đổi khóa; mọi khóa hết thì báo QuotaExceeded; đếm đơn vị quota", async () => {
    const used: string[] = [];
    const yt = new YtClient(["A", "B"], async (url) => {
      const key = new URL(url).searchParams.get("key")!;
      used.push(key);
      return key === "A" ? quota() : json(200, { items: [] });
    });
    expect(await yt.get("videos", { id: "x" })).toEqual({ items: [] });
    expect(used).toEqual(["A", "B"]);
    expect(yt.units).toBe(2);
    const dead = new YtClient(["A"], async () => quota());
    await expect(dead.get("videos", { id: "x" })).rejects.toBeInstanceOf(QuotaExceeded);
  });

  it("đọc danh sách video tải lên, dừng khi gặp video đã có trong chỉ mục", async () => {
    let pages = 0;
    const yt = new YtClient(["A"], async (url) => {
      pages++;
      const token = new URL(url).searchParams.get("pageToken");
      const ids = token ? ["v3", "v4"] : ["v1", "v2"];
      return json(200, {
        nextPageToken: token ? "" : "P2",
        items: ids.map((id) => ({ snippet: { title: `Lễ hội ${id}`, description: "", publishedAt: "2025-01-01" }, contentDetails: { videoId: id } })),
      });
    });
    const items = await fetchUploads(yt, "UUx", { maxPages: 10, known: new Set(["v2"]), stopAtKnown: true });
    expect(items.map((i) => i.id)).toEqual(["v1", "v2"]);
    expect(pages).toBe(1);
  });

  it("đọc RSS của kênh (không cần khóa)", async () => {
    const xml = `<feed><entry><yt:videoId>abcdefghijk</yt:videoId><title>Lễ hội Gò Đống Đa &amp; Ngọc Hồi</title><published>2026-01-01T00:00:00Z</published><media:group><media:description>mô tả</media:description></media:group></entry></feed>`;
    const items = await fetchRss("UCx", async () => new Response(xml, { status: 200 }));
    expect(items).toEqual([{ id: "abcdefghijk", title: "Lễ hội Gò Đống Đa & Ngọc Hồi", description: "mô tả", publishedAt: "2026-01-01T00:00:00Z" }]);
  });
});

describe("dựng chỉ mục", () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "dvhk-index-"));
    file = path.join(dir, "video-index.json");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** YouTube API giả: mỗi kênh có 2 video, một video lịch sử, một video thời tiết. */
  const fakeYoutube = async (url: string) => {
    const u = new URL(url);
    const ep = u.pathname.split("/").pop();
    if (ep === "channels") return json(200, { items: [{ id: `UC${u.searchParams.get("forHandle")}`, snippet: { title: "Kênh" } }] });
    if (ep === "playlistItems") {
      const pl = u.searchParams.get("playlistId")!;
      return json(200, {
        items: [
          { snippet: { title: "Phim tài liệu trận Bạch Đằng", description: "Ngô Quyền" }, contentDetails: { videoId: `${pl}-a`, videoPublishedAt: "2025-01-01" } },
          { snippet: { title: "Dự báo thời tiết", description: "" }, contentDetails: { videoId: `${pl}-b`, videoPublishedAt: "2025-01-01" } },
        ],
      });
    }
    if (ep === "videos") {
      const ids = u.searchParams.get("id")!.split(",");
      return json(200, {
        items: ids.map((id) => ({
          id,
          contentDetails: { duration: id.endsWith("-a") ? "PT12M" : "PT30S" },
          status: { privacyStatus: "public", uploadStatus: "processed", embeddable: true },
          snippet: { liveBroadcastContent: "none" },
        })),
      });
    }
    return json(404, {});
  };

  it("chỉ giữ video có dấu hiệu lịch sử, kèm thời lượng và quyền nhúng; không dùng lệnh tìm kiếm", async () => {
    const urls: string[] = [];
    const r = await buildVideoIndex({ mode: "update", keys: ["K"], file, fetchImpl: async (u) => (urls.push(u), fakeYoutube(u)) });
    const data = JSON.parse(readFileSync(file, "utf8")) as VideoIndexFile;
    expect(r.videos).toBeGreaterThan(0);
    expect(data.videos.every((v) => v.title.includes("Bạch Đằng") && v.durationSec === 720 && v.embeddable === true)).toBe(true);
    expect(urls.some((u) => u.includes("/search?"))).toBe(false);
    expect(r.units).toBe(urls.length);
  });

  it("mục quá 30 ngày mà không làm mới được thì bị bỏ", async () => {
    const old: VideoIndexFile = {
      version: 1,
      builtAt: "2025-01-01",
      sources: [],
      videos: [
        {
          id: "cu123456789",
          channelId: "UCx",
          channel: "x",
          title: "Lễ hội cũ",
          description: "",
          publishedAt: "",
          durationSec: 300,
          embeddable: true,
          fetchedAt: new Date(Date.now() - 40 * 86_400_000).toISOString(),
        },
      ],
    };
    writeFileSync(file, JSON.stringify(old));
    // Chế độ không khóa: làm mới qua oEmbed; video đã gỡ (oEmbed 404) thì bỏ.
    const feed = async (url: string | URL | Request) =>
      String(url).includes("oembed") ? new Response("", { status: 404 }) : new Response("<feed></feed>", { status: 200 });
    await buildVideoIndex({ mode: "rss", file, fetchImpl: feed });
    const data = JSON.parse(readFileSync(file, "utf8")) as VideoIndexFile;
    expect(data.videos.find((v) => v.id === "cu123456789")).toBeUndefined();
    // Video còn (oEmbed 200): làm mới, tính lại hạn 30 ngày.
    writeFileSync(file, JSON.stringify(old));
    const alive = async (url: string | URL | Request) =>
      String(url).includes("oembed") ? Response.json({ title: "Lễ hội mới" }) : new Response("<feed></feed>", { status: 200 });
    await buildVideoIndex({ mode: "rss", file, fetchImpl: alive });
    const kept = (JSON.parse(readFileSync(file, "utf8")) as VideoIndexFile).videos.find((v) => v.id === "cu123456789");
    expect(kept?.title).toBe("Lễ hội mới");
    expect(Date.now() - Date.parse(kept!.fetchedAt)).toBeLessThan(60_000);
  });

  it("chế độ update thiếu khóa thì báo lỗi rõ ràng", async () => {
    await expect(buildVideoIndex({ mode: "update", keys: [], file })).rejects.toThrow(/YOUTUBE_API_KEYS/);
  });
});
