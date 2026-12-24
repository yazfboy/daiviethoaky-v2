import { isConversationId, MAX_PUT_BYTES, readPutBody } from "@/lib/historyProtocol";
import { forbiddenOrigin, sameOrigin } from "@/lib/server/authRoutes";
import { historyError, historyOk, withHistoryUser } from "@/lib/server/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Một cuộc trò chuyện của tài khoản (Phase 12). Mã cuộc của người khác luôn nhận 404, không lộ là có tồn tại.

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  return withHistoryUser(req, async ({ uid, store }) => {
    if (!isConversationId(id)) return historyError("NOT_FOUND", 404);
    const c = await store.getConversation(uid, id);
    if (c === "gone") return historyError("GONE", 410);
    return c ? historyOk({ conversation: c }) : historyError("NOT_FOUND", 404);
  });
}

export async function PUT(req: Request, { params }: Ctx): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const { id } = await params;
  return withHistoryUser(req, async ({ uid, store }) => {
    if (!isConversationId(id)) return historyError("NOT_FOUND", 404);
    if (Number(req.headers.get("content-length") ?? 0) > MAX_PUT_BYTES) return historyError("TOO_LARGE", 413);
    let body: ReturnType<typeof readPutBody> = null;
    try {
      const raw = await req.text();
      if (raw.length > MAX_PUT_BYTES) return historyError("TOO_LARGE", 413);
      body = readPutBody(JSON.parse(raw));
    } catch {
      // không phải JSON
    }
    if (!body) return historyError("BAD_REQUEST", 400);
    const r = await store.saveMessages(uid, id, body);
    if (r === "gone") return historyError("GONE", 410);
    if (r === "not-found") return historyError("NOT_FOUND", 404);
    if (r === "full") return historyError("FULL", 409);
    return historyOk({ ok: true });
  });
}

export async function DELETE(req: Request, { params }: Ctx): Promise<Response> {
  if (!sameOrigin(req)) return forbiddenOrigin();
  const { id } = await params;
  return withHistoryUser(req, async ({ uid, store }) => {
    if (!isConversationId(id) || !(await store.deleteConversation(uid, id))) return historyError("NOT_FOUND", 404);
    return historyOk({ ok: true });
  });
}
