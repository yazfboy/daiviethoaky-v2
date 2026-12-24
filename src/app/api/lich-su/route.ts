import { historyOk, withHistoryUser } from "@/lib/server/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/lich-su: danh sách các cuộc trò chuyện của tài khoản, mới nhất trước (Phase 12).
export function GET(req: Request): Promise<Response> {
  return withHistoryUser(req, async ({ uid, store }) => historyOk({ conversations: await store.listConversations(uid) }));
}
