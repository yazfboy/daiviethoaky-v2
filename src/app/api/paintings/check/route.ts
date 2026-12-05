import { getPaintingStore } from "@/lib/server/painting/paintingStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/paintings/check { ids: string[] } → { missing: string[] } (Phase 7).
// Mở lại lịch sử: trình duyệt hỏi một lần những tranh nào không còn trên máy chủ (ổ đĩa Render gói miễn phí bị xóa
// khi khởi động lại), để hiện một dòng chữ thay cho khung ảnh vỡ và không gây lỗi 404.

const MAX_IDS = 200;

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const raw = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(raw)) return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  const ids = [...new Set(raw.filter((x): x is string => typeof x === "string"))].slice(0, MAX_IDS);
  const store = getPaintingStore();
  const missing = ids.filter((id) => !store.hasImage(id));
  return Response.json({ missing }, { headers: { "Cache-Control": "no-store" } });
}
