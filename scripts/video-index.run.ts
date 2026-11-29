import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildVideoIndex, type BuildMode } from "@/lib/server/video/indexBuilder";

// Dựng / cập nhật chỉ mục video: npm run video:index → data/video-index.json
//   VIDEO_INDEX_MODE=update (mặc định) | full | rss | seed
//   update/full cần YOUTUBE_API_KEYS trong .env. rss, seed không cần khóa.
//   seed: VIDEO_INDEX_SEED=maVideo1,maVideo2 (chỉ để phát triển / kiểm thử).

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "..", ".env"));
} catch {
  // không có .env: dùng biến môi trường sẵn có
}

const mode = (process.env.VIDEO_INDEX_MODE?.trim() || "update") as BuildMode;

describe("Chỉ mục video", () => {
  it(
    `dựng chỉ mục (chế độ ${mode})`,
    async () => {
      expect(["update", "full", "rss", "seed"], "VIDEO_INDEX_MODE không hợp lệ").toContain(mode);
      const seedIds = (process.env.VIDEO_INDEX_SEED ?? "").split(/[,\s]+/).filter(Boolean);
      const r = await buildVideoIndex({ mode, seedIds, log: (s) => console.log(s) });
      console.log(
        `\nXong: ${r.videos} video trong chỉ mục (thêm ${r.added}, làm mới ${r.refreshed}, bỏ ${r.removed}) · ` +
          `quota đã dùng: ${r.units} đơn vị${r.stoppedByQuota ? " · DỪNG GIỮA CHỪNG VÌ HẾT HẠN MỨC" : ""}\nFile: ${path.relative(process.cwd(), r.file)}`,
      );
      expect(r.videos, "Chỉ mục rỗng").toBeGreaterThan(0);
    },
    60 * 60_000,
  );
});
