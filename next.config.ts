import type { NextConfig } from "next";

/**
 * Chính sách bảo mật nội dung (CSP):
 * - img-src: ảnh chỉ tải từ chính site và máy chủ ảnh Wikimedia Commons (Phase 3). Khớp ALLOWED_IMAGE_HOSTS trong
 *   src/lib/media/urls.ts. Sa bàn (Phase 8) là SVG vẽ ngay trong trang, không tải ảnh từ nơi khác.
 * - frame-src: không cho nhúng khung nào (video YouTube đã gỡ ở Phase 8).
 * - Phase 12: ảnh đại diện tài khoản Google (lh3.googleusercontent.com...).
 */
const CSP = [
  "img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org https://*.googleusercontent.com",
  "frame-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Nén gzip cho HTML, JS, CSS (Phase 6, chủ dự án duyệt: Lighthouse mobile 76/74 → 88/89).
  // Luồng chữ /api/chat không bị nén, không bị gom: route gửi Cache-Control "no-transform" nên bộ nén bỏ qua.
  compress: true,
  poweredByHeader: false,
  // Không gửi source map phía trình duyệt ở bản build.
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: CSP }] },
      // Logo, rồng, chân dung (Phase 9) và file âm thanh tĩnh (Phase 10): cho trình duyệt giữ 7 ngày. Đổi file thì đổi tên.
      {
        source: "/:dir(nhan-dien|rong|chan-dung|am-thanh)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
};

export default nextConfig;
