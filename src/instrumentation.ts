// Chạy một lần khi máy chủ Next.js khởi động (Phase 7).
// Chỉ mục video đóng gói lúc build đã cũ (≥ 21 ngày, vd lâu không deploy) thì cập nhật ở nền để giữ đúng hạn 30 ngày
// của YouTube API. Không chờ: máy chủ sẵn sàng phục vụ ngay; kiểm lại mỗi ngày nếu máy chủ còn thức.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VIDEO_INDEX_AUTO_REFRESH?.trim().toLowerCase() === "false") return;
  const { refreshStaleIndexInBackground } = await import("@/lib/server/video/indexTransfer");
  void refreshStaleIndexInBackground();
  setInterval(() => void refreshStaleIndexInBackground(), 24 * 3600_000).unref();
}
