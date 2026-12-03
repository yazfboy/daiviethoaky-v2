import { isValidPaintingId } from "@/lib/media/painting";
import { getPaintingStore } from "@/lib/server/painting/paintingStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/paintings/[id]: phục vụ file tranh AI đã lưu trên đĩa của server (AC9: trình duyệt không gọi thẳng dịch vụ vẽ).

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!isValidPaintingId(id)) {
    return new Response("Not Found", { status: 404 });
  }
  const img = getPaintingStore().readImage(id);
  if (!img) {
    return new Response("Not Found", { status: 404 });
  }
  return new Response(new Uint8Array(img.bytes), {
    status: 200,
    headers: {
      "Content-Type": img.mime,
      "Content-Length": String(img.bytes.length),
      "Cache-Control": "public, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
