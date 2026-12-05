import { getVideoIndex } from "@/lib/server/video/videoIndex";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/health: kiểm tra máy chủ đã sẵn sàng (Phase 7).
// - Render dùng làm health check.
// - Trang cổng vào trên github.io gọi khác nguồn để biết lúc máy chủ thức dậy: có CORS "*", không lưu bộ nhớ đệm.
//   Trang chờ của Render lúc máy chủ đang ngủ không có header CORS này, nên trang cổng không nhận nhầm.
// - Màn chat gọi để đánh thức sớm và để biết máy chủ khởi động lại xong.

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};

export function GET(): Response {
  const index = getVideoIndex();
  return Response.json(
    { ok: true, app: "dai-viet-hoa-ky", uptimeSec: Math.round(process.uptime()), videoIndex: index?.size ?? 0 },
    { headers: HEADERS },
  );
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: { ...HEADERS, "Access-Control-Allow-Methods": "GET" } });
}
