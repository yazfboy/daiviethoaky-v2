import type { CharacterId } from "@/lib/characters";
import { PRESENT_YEAR } from "@/lib/media/catalog";
import type { SaBanRef } from "@/lib/saBan/types";

// DANH MỤC SA BÀN (Phase 8): phần nhẹ, dùng cho AI Đạo diễn, lịch sử trò chuyện và tiêu đề khung minh họa.
// Hình vẽ từng giai đoạn nằm ở src/lib/saBan/tran/<trận>.ts, chỉ tải khi cần vẽ.
// Mã trận và mã giai đoạn không đổi sau khi chủ dự án duyệt: lịch sử chat lưu sa bàn theo mã.
// Mỗi trận có tài liệu docs/sa-ban/<trận>.md; test đối chiếu danh sách giai đoạn ở ba nơi.

export interface StageInfo {
  id: string;
  title: string;
  /** Tên ngắn cho hàng nút ở màn hình điện thoại. */
  short: string;
  /** Khi nào chọn giai đoạn này (gợi ý cho AI Đạo diễn, không hiện ra giao diện). */
  when: string;
}

export interface BattleInfo {
  id: string;
  name: string;
  year: number;
  /** Chủ đề ảnh của cùng trận trong kho ảnh: hiện thay khi không tải được sa bàn. */
  topic: string | null;
  stages: StageInfo[];
}

export const BATTLES: BattleInfo[] = [
  {
    id: "bach-dang-938",
    name: "Trận Bạch Đằng năm 938",
    year: 938,
    topic: "bach-dang-938",
    stages: [
      {
        id: "keo-den",
        title: "Hai bên kéo đến",
        short: "Kéo đến",
        when: "hỏi chung về trận Bạch Đằng năm 938, nguyên do, Kiều Công Tiễn, quân Nam Hán sang, Hoằng Tháo, Tiêu Ích can vua Nam Hán",
      },
      {
        id: "cam-coc",
        title: "Cắm cọc ở cửa biển",
        short: "Cắm cọc",
        when: "hỏi về kế cắm cọc, chuẩn bị trận, chọn chỗ đánh, cọc làm thế nào, cắm ở đâu",
      },
      {
        id: "nhu-dich",
        title: "Nhử địch lúc triều lên",
        short: "Nhử địch",
        when: "hỏi về nhử địch, khiêu chiến, giả thua, nước triều lên, dụ thuyền giặc vào bãi cọc",
      },
      {
        id: "phan-cong",
        title: "Triều rút, phản công",
        short: "Phản công",
        when: "hỏi về lúc triều rút, phản công, thuyền giặc mắc cọc, Hoằng Tháo chết thế nào",
      },
      {
        id: "ket-cuc",
        title: "Nam Hán rút về",
        short: "Kết cục",
        when: "hỏi về kết cục trận, vua Nam Hán làm gì sau trận, ý nghĩa trận đánh, Ngô Quyền xưng vương",
      },
    ],
  },
];

const BY_ID = new Map(BATTLES.map((b) => [b.id, b]));

export function getBattleInfo(id: string): BattleInfo | undefined {
  return BY_ID.get(id);
}

/** Vị trí (từ 0) của giai đoạn trong trận; -1 nếu không có. */
export function stageIndex(battle: BattleInfo, stageId: string): number {
  return battle.stages.findIndex((s) => s.id === stageId);
}

/** Trận nhân vật được xem: xảy ra không muộn hơn năm "hiện tại" của nhân vật. */
export function battlesFor(characterId: string): BattleInfo[] {
  const present = PRESENT_YEAR[characterId as CharacterId];
  if (present === undefined) return [];
  return BATTLES.filter((b) => b.year <= present);
}

/** Mã sa bàn gửi cho AI Đạo diễn: "<trận>/<giai đoạn>". */
export function saBanCode(battle: string, stage: string): string {
  return `${battle}/${stage}`;
}

/** Đọc mã "<trận>/<giai đoạn>"; mã lạ thì null. */
export function parseSaBanCode(code: unknown): { battle: string; stage: string } | null {
  if (typeof code !== "string" || code.length > 80) return null;
  const [battle, stage, ...rest] = code.split("/");
  if (rest.length > 0 || !battle || !stage) return null;
  const info = getBattleInfo(battle);
  return info && stageIndex(info, stage) >= 0 ? { battle, stage } : null;
}

/** Mã sa bàn của mọi giai đoạn mọi trận nhân vật được xem. */
export function saBanCodesFor(characterId: string): string[] {
  return battlesFor(characterId).flatMap((b) => b.stages.map((s) => saBanCode(b.id, s.id)));
}

/** Giữ lại tham chiếu sa bàn hợp lệ trong lịch sử; mã trận hay mã giai đoạn lạ thì bỏ. */
export function sanitizeSaBanRef(raw: unknown): SaBanRef | null {
  if (!raw || typeof raw !== "object") return null;
  const { kind, battle, stage } = raw as { kind?: unknown; battle?: unknown; stage?: unknown };
  if (kind !== "sa-ban" || typeof battle !== "string" || typeof stage !== "string") return null;
  return parseSaBanCode(saBanCode(battle, stage)) ? { kind: "sa-ban", battle, stage } : null;
}
