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
        when: "hỏi chung về trận Bạch Đằng năm 938, nguyên do, Kiều Công Tiễn cầu cứu Nam Hán, quân Nam Hán sang, Hoằng Tháo, Tiêu Ích can vua Nam Hán",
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
  {
    id: "bach-dang-1288",
    name: "Trận Bạch Đằng năm 1288",
    year: 1288,
    topic: "bach-dang-1288",
    stages: [
      {
        id: "lui-quan",
        title: "Quân Nguyên lui quân",
        short: "Lui quân",
        when: "hỏi chung về trận Bạch Đằng năm 1288, vì sao quân Nguyên phải rút, giặc rút bằng đường nào, Thoát Hoan cho thủy quân về trước, Ô Mã Nhi, Phàn Tiếp, trận Trúc Động",
      },
      {
        id: "cam-coc",
        title: "Cắm cọc, phủ cỏ chờ giặc",
        short: "Cắm cọc",
        when: "hỏi về việc cắm cọc, phủ cỏ, chuẩn bị trận địa năm 1288, các bãi cọc Yên Giang, Đồng Vạn Muối, Đồng Má Ngựa",
      },
      {
        id: "nhu-dich",
        title: "Nhử địch lúc triều lên",
        short: "Nhử địch",
        when: "hỏi về nhử thủy quân Nguyên, khiêu chiến, giả thua, nước triều lên ở trận 1288",
      },
      {
        id: "phan-cong",
        title: "Nước rút, đánh tan thủy quân Nguyên",
        short: "Phản công",
        when: "hỏi về lúc nước rút ở trận 1288, Nguyễn Khoái, hai vua đem quân tới, thuyền Nguyên mắc cọc, Phàn Tiếp",
      },
      {
        id: "ket-cuc",
        title: "Bắt Ô Mã Nhi, Thoát Hoan chạy về",
        short: "Kết cục",
        when: "hỏi về kết cục trận 1288, bắt Ô Mã Nhi, Đỗ Hành, Thoát Hoan chạy về, dâng tù binh ở Chiêu Lăng, ý nghĩa trận đánh",
      },
    ],
  },
  {
    id: "chi-lang-xuong-giang-1427",
    name: "Trận Chi Lăng – Xương Giang năm 1427",
    year: 1427,
    topic: null,
    stages: [
      {
        id: "ha-thanh",
        title: "Hạ thành Xương Giang",
        short: "Hạ thành",
        when: "hỏi chung về trận Chi Lăng – Xương Giang năm 1427, kế vây thành diệt viện, vì sao không đánh Đông Quan trước, hạ thành Xương Giang, Trần Nguyên Hãn, Kim Dận, Lý Nhậm",
      },
      {
        id: "nhu-dich",
        title: "Nhử địch từ Pha Lũy về Chi Lăng",
        short: "Nhử địch",
        when: "hỏi về lúc viện binh nhà Minh sang, sang mấy đạo, đi đường nào, Trần Lựu giả thua, lui từ Pha Lũy qua Khâu Ôn, ải Lưu về Chi Lăng, nhử Liễu Thăng",
      },
      {
        id: "chi-lang",
        title: "Phục binh Chi Lăng, chém Liễu Thăng",
        short: "Chi Lăng",
        when: "hỏi về trận phục kích ở ải Chi Lăng, Liễu Thăng chết thế nào, núi Mã Yên, cầu hỏng, đồng lầy, Lê Sát, Lưu Nhân Chú",
      },
      {
        id: "truy-kich",
        title: "Đánh tiếp ở Cần Trạm, Phố Cát",
        short: "Cần Trạm",
        when: "hỏi về sau khi Liễu Thăng chết, trận Cần Trạm, Phố Cát, Lương Minh, Lý Khánh, Lê Lý, Lê Văn An đem quân tới",
      },
      {
        id: "xuong-giang",
        title: "Vây diệt ở cánh đồng Xương Giang",
        short: "Xương Giang",
        when: "hỏi về trận cuối ở cánh đồng Xương Giang, Thôi Tụ, Hoàng Phúc, quân Thiết đột, Mộc Thạnh bỏ chạy, Vương Thông xin hòa, ý nghĩa trận đánh",
      },
    ],
  },
  {
    id: "ngoc-hoi-dong-da-1789",
    name: "Trận Ngọc Hồi – Đống Đa năm 1789",
    year: 1789,
    topic: "ngoc-hoi-dong-da",
    stages: [
      {
        id: "rut-quan",
        title: "Nhường Thăng Long, lui về Tam Điệp",
        short: "Lui quân",
        when: "hỏi chung về trận Ngọc Hồi – Đống Đa, hỏi chung việc đại phá quân Thanh Tết Kỷ Dậu 1789, quân Thanh kéo sang, Lê Chiêu Thống cầu viện, vì sao bỏ Thăng Long, lui về giữ Tam Điệp, Ngô Văn Sở, Ngô Thì Nhậm",
      },
      {
        id: "than-toc",
        title: "Năm đạo quân thần tốc ra Thăng Long",
        short: "Thần tốc",
        when: "hỏi về cuộc hành quân thần tốc ra Bắc, chia năm đạo quân ở Tam Điệp, lời hẹn mồng 7 Tết vào Thăng Long, vượt sông Gián Khẩu đêm 30 Tết, đô đốc Lộc, đô đốc Tuyết đi đường biển",
      },
      {
        id: "ha-hoi",
        title: "Vây đồn Hà Hồi",
        short: "Hà Hồi",
        when: "hỏi về trận Hà Hồi đêm mồng 3 Tết, bắc loa gọi hàng, bắt quân do thám ở Phú Xuyên",
      },
      {
        id: "ngoc-hoi",
        title: "Phá đồn Ngọc Hồi, dồn giặc xuống Đầm Mực",
        short: "Ngọc Hồi",
        when: "hỏi về trận Ngọc Hồi sáng mồng 5 Tết, voi chiến, ván bọc rơm ướt, nghi binh trên đê, Đại Áng, đô đốc Bảo, Đầm Mực",
      },
      {
        id: "dong-da",
        title: "Đánh úp đồn Khương Thượng ở Đống Đa",
        short: "Đống Đa",
        when: "hỏi về trận Đống Đa, đồn Khương Thượng, Sầm Nghi Đống thắt cổ, quân Điền Châu, cánh quân phía tây, gò Đống Đa",
      },
      {
        id: "thang-long",
        title: "Tôn Sĩ Nghị chạy, Quang Trung vào Thăng Long",
        short: "Thăng Long",
        when: "hỏi về Tôn Sĩ Nghị bỏ chạy, cầu phao đứt, Lê Chiêu Thống chạy theo, trưa mồng 5 vào Thăng Long, kết cục và ý nghĩa trận đánh",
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
