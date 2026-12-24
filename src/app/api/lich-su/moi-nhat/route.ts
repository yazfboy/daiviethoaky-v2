import { getCharacter } from "@/lib/characters";
import { historyError, historyOk, withHistoryUser } from "@/lib/server/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/lich-su/moi-nhat?nhan-vat=<id>: cuộc gần nhất với một nhân vật, kèm lời thoại; chưa có thì null (Phase 12).
export function GET(req: Request): Promise<Response> {
  return withHistoryUser(req, async ({ uid, store }) => {
    const character = getCharacter(new URL(req.url).searchParams.get("nhan-vat") ?? "");
    if (!character) return historyError("BAD_REQUEST", 400);
    return historyOk({ conversation: await store.latestConversation(uid, character.id) });
  });
}
