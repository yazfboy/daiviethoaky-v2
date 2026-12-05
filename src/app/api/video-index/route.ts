import { checkTransferToken, readIndexFile } from "@/lib/server/video/indexTransfer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/video-index: chỉ cho bước build của lần deploy sau lấy chỉ mục video đang chạy (Phase 7).
// Cần header Authorization: Bearer <mã suy ra từ YOUTUBE_API_KEYS>; sai mã thì 401, không ai khác đọc được.

export function GET(req: Request): Response {
  if (!checkTransferToken(req.headers.get("authorization"))) {
    return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const data = readIndexFile();
  if (!data) return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
