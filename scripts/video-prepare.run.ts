import path from "node:path";
import { describe, it } from "vitest";
import { prepareIndexForDeploy } from "@/lib/server/video/indexTransfer";

// Bước build trên Render (npm run build:render): chuẩn bị chỉ mục video để đóng gói vào bản deploy.
// Không bao giờ làm hỏng build: lỗi YouTube / hết quota thì giữ phần đã có (xem prepareIndexForDeploy).
//   VIDEO_INDEX_SOURCE_URL: URL bản app đang chạy để lấy chỉ mục (mặc định RENDER_EXTERNAL_URL của Render).

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "..", ".env"));
} catch {
  // không có .env (trên Render): dùng biến môi trường của service
}

describe("Chuẩn bị chỉ mục video cho bản deploy", () => {
  it(
    "lấy / cập nhật chỉ mục",
    async () => {
      const appUrl = process.env.VIDEO_INDEX_SOURCE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || undefined;
      const r = await prepareIndexForDeploy({ appUrl, log: (s) => console.log(s) });
      console.log(
        `\nChỉ mục đóng gói: ${r.videos} video (nguồn: ${r.source}${r.build ? `, quota đã dùng: ${r.build.units} đơn vị` : ", không gọi YouTube API"})` +
          (r.error ? ` · lỗi: ${r.error}` : ""),
      );
    },
    90 * 60_000,
  );
});
