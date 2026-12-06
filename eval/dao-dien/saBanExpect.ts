import { battlesFor } from "@/lib/saBan/catalog";
import type { DirectorOutcome } from "@/lib/server/director";

// Phase 8 (AC5): lượt kể về một trận có sa bàn thì ra sa bàn, không ra ảnh hay tranh thay thế. Bộ ảnh và bộ tranh giữ
// nguyên câu hỏi; câu nào kỳ vọng ảnh của một trận có sa bàn (nhân vật được xem trận ấy) thì đổi thành kỳ vọng sa bàn
// của chính trận ấy, giai đoạn nào cũng được (bộ sa bàn mới chấm giai đoạn).

/** Mã trận có sa bàn ứng với chủ đề ảnh, nếu nhân vật được xem trận ấy. */
export function saBanBattleFor(characterId: string, topicId: string): string | null {
  return battlesFor(characterId).find((b) => b.topic === topicId)?.id ?? null;
}

/** Kết quả một lượt, viết gọn để so và in báo cáo: "sa-ban:<trận>/<giai đoạn>", mã chủ đề ảnh, hoặc "none". */
export function shotCode(o: DirectorOutcome): string {
  if (o.shot.kind === "sa-ban") return `sa-ban:${o.shot.battle}/${o.shot.stage}`;
  if (o.shot.kind === "image") return o.shot.topicId;
  return "none";
}

/** Lượt có khớp kỳ vọng `want` (mã chủ đề hoặc "none") không, sau khi đổi trận có sa bàn sang sa bàn. */
export function matchesExpect(characterId: string, want: string, o: DirectorOutcome): boolean {
  if (want === "none") return o.shot.kind === "none";
  const battle = saBanBattleFor(characterId, want);
  if (battle) return o.shot.kind === "sa-ban" && o.shot.battle === battle;
  return o.shot.kind === "image" && o.shot.topicId === want;
}

/** Chữ kỳ vọng cho báo cáo. */
export function expectText(characterId: string, want: string): string {
  if (want === "none") return "không ảnh";
  const battle = saBanBattleFor(characterId, want);
  return battle ? `sa bàn ${battle} (giai đoạn nào cũng được)` : `có ảnh, ${want}`;
}
