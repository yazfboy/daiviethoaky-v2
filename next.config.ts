import type { NextConfig } from "next";

/**
 * Chính sách bảo mật nội dung (CSP):
 * - img-src: ảnh chỉ tải từ chính site, máy chủ ảnh Wikimedia Commons (Phase 3) và ảnh xem trước video YouTube
 *   (i.ytimg.com, Phase 4). Khớp ALLOWED_IMAGE_HOSTS trong src/lib/media/urls.ts và YOUTUBE_THUMB_HOST trong
 *   src/lib/media/video.ts.
 * - frame-src: khung nhúng duy nhất được phép là trình phát YouTube ở chế độ hạn chế cookie; mọi khung khác bị chặn.
 *   Khớp YOUTUBE_EMBED_HOST trong src/lib/media/video.ts.
 */
const CSP = [
  "img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org https://i.ytimg.com",
  "frame-src https://www.youtube-nocookie.com",
].join("; ");

const nextConfig: NextConfig = {
  // Tắt nén gzip để luồng chữ (stream) tới trình duyệt ngay, không bị gom lại.
  compress: false,
  poweredByHeader: false,
  // Không gửi source map phía trình duyệt ở bản build.
  productionBrowserSourceMaps: false,
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: CSP }] }];
  },
};

export default nextConfig;
