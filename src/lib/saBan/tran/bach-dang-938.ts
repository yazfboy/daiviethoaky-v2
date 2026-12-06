import type { BattleData, Source } from "@/lib/saBan/types";

// Sa bàn trận Bạch Đằng năm 938. Bản để duyệt: docs/sa-ban/bach-dang-938.md (cùng mã giai đoạn, cùng nguồn).
// Chưa tìm thấy bãi cọc nào có niên đại 938: mọi vị trí quân, cọc và hướng đi đều là ước đoán (approx).

const TTTG: Source = { work: "Tư trị thông giám", at: "quyển 281" };
const TOAN_THU: Source = { work: "Đại Việt sử ký toàn thư", at: "Ngoại kỷ, quyển 5" };
const VSL: Source = { work: "Việt sử lược", at: "quyển thượng, Ngô kỷ" };
const TNDS: Source = { work: "Tân Ngũ đại sử", at: "quyển 65, Nam Hán thế gia" };
const CUONG_MUC: Source = { work: "Khâm định Việt sử thông giám cương mục", at: "Tiền biên, quyển 5" };
const TU_LUONG_XAM: Source = {
  work: "Báo Sài Gòn Giải Phóng, 08/02/2025",
  at: "Từ Lương Xâm, căn cứ bản doanh của Ngô Quyền năm 938 (vị trí theo di tích)",
};

/**
 * Bãi cọc ước đoán. Toàn thư chép cọc cắm "ở hai bên cửa biển": vẽ hai dải hai bên luồng, chắn khúc sông dưới bãi
 * Nhà Mạc, chỗ luồng quặt xuống cửa Nam Triệu. Số hàng, độ dài không nguồn nào ghi.
 */
const COC_BAC = {
  id: "coc-bac",
  kind: "coc" as const,
  area: [
    [106.8135, 20.8402],
    [106.8275, 20.8408],
    [106.8275, 20.8336],
    [106.8135, 20.8334],
  ] as const,
  label: "Bãi cọc bờ bắc",
  approx: true,
};
const COC_NAM = {
  id: "coc-nam",
  kind: "coc" as const,
  area: [
    [106.8135, 20.8304],
    [106.8275, 20.8306],
    [106.8265, 20.8232],
    [106.8135, 20.8248],
  ] as const,
  label: "Bãi cọc bờ nam",
  approx: true,
};
/** Lúc triều lên: cọc chìm dưới nước, vẽ nhạt. */
const COC_CHIM = [
  { ...COC_BAC, state: "chim" as const },
  { ...COC_NAM, state: "chim" as const },
];

const battle: BattleData = {
  id: "bach-dang-938",
  base: "bach-dang",
  sides: [
    { id: "dai-viet", name: "Quân Ngô Quyền", tone: "son" },
    { id: "nam-han", name: "Quân Nam Hán", tone: "cham" },
  ],
  places: [
    { id: "song-bach-dang", name: "Sông Bạch Đằng", at: [106.7565, 20.8935], kind: "song" },
    { id: "cua-bien", name: "Cửa biển", at: [106.853, 20.797], kind: "bien" },
    { id: "bien", name: "Biển", at: [107.02, 20.672], kind: "bien" },
  ],
  oldGeo: [
    {
      id: "ha-nam",
      kind: "bai-trieu",
      label: "Bãi triều, nay là đảo Hà Nam",
      shape: "dao-ha-nam",
      labelAt: [106.822, 20.886],
      source: "Báo Nhân Dân, báo Lao Động: vùng đảo Hà Nam được quai đê lấn biển từ năm 1434",
    },
  ],
  geoNote:
    "Bờ sông, bờ biển vẽ theo ngày nay. Năm 938 mực nước biển thấp hơn nay chừng 1 m, vùng đảo Hà Nam còn là bãi triều; đường bờ năm ấy chưa dựng lại được.",
  stages: [
    {
      id: "keo-den",
      time: "Cuối năm 938",
      summary:
        "Kiều Công Tiễn giết Dương Đình Nghệ rồi cầu cứu Nam Hán. Vua Nam Hán sai con là Hoằng Tháo đem thủy quân theo đường sông Bạch Đằng sang. Ngô Quyền từ Ái Châu ra, giết Tiễn trước khi Hoằng Tháo tới.",
      camera: [106.55, 20.68, 107.08, 21.0],
      units: [
        { id: "ngo-quyen", side: "dai-viet", kind: "chu-tuong", label: "Ngô Quyền", at: [106.705, 20.866], approx: true },
        { id: "nh-thuy", side: "nam-han", kind: "thuy", label: "Thủy quân Hoằng Tháo", at: [106.955, 20.748], approx: true },
      ],
      moves: [
        {
          id: "dv-xuong",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.556, 20.962],
            [106.6, 20.925],
            [106.648, 20.893],
            [106.705, 20.866],
          ],
          approx: true,
          units: ["ngo-quyen"],
        },
        {
          id: "nh-sang",
          side: "nam-han",
          kind: "tien",
          path: [
            [107.075, 20.716],
            [107.03, 20.722],
            [106.99, 20.734],
            [106.955, 20.748],
          ],
          approx: true,
          units: ["nh-thuy"],
        },
      ],
      marks: [],
      sources: [TTTG, TOAN_THU, VSL, TNDS],
    },
    {
      id: "cam-coc",
      time: "Trước khi quân Nam Hán tới cửa sông",
      summary:
        "Ngô Quyền cho lén cắm cọc lớn vót nhọn, đầu bịt sắt, ở hai bên cửa biển, chờ thuyền giặc theo con nước lọt vào trong hàng cọc.",
      camera: [106.7, 20.775, 106.9, 20.905],
      units: [
        { id: "dv-thuy", side: "dai-viet", kind: "thuy", label: "Quân Ngô Quyền chờ", at: [106.768, 20.849], state: "an", approx: true },
        { id: "ngo-quyen", side: "dai-viet", kind: "chu-tuong", label: "Ngô Quyền", at: [106.736, 20.8365], approx: true },
        { id: "nh-thuy", side: "nam-han", kind: "thuy", label: "Thủy quân Hoằng Tháo", at: [106.87, 20.776], approx: true },
      ],
      moves: [],
      marks: [COC_BAC, COC_NAM],
      sources: [TOAN_THU, TTTG, VSL, TNDS, TU_LUONG_XAM],
    },
    {
      id: "nhu-dich",
      time: "Lúc nước triều lên",
      summary:
        "Triều lên ngập kín bãi cọc. Thuyền nhẹ của Ngô Quyền ra khiêu chiến rồi giả thua chạy vào. Hoằng Tháo đem cả hạm đội đuổi theo, vượt qua hàng cọc đang chìm dưới nước.",
      camera: [106.758, 20.797, 106.858, 20.856],
      units: [
        { id: "dv-thuy", side: "dai-viet", kind: "thuy", label: "Quân Ngô Quyền chờ", at: [106.768, 20.849], state: "an", approx: true },
        { id: "ngo-quyen", side: "dai-viet", kind: "chu-tuong", label: "Ngô Quyền", at: [106.7605, 20.8425], approx: true },
        { id: "dv-nhe", side: "dai-viet", kind: "thuy", label: "Thuyền nhẹ", at: [106.786, 20.8365], approx: true },
        { id: "nh-thuy", side: "nam-han", kind: "thuy", label: "Thủy quân Nam Hán", at: [106.8045, 20.8272], approx: true },
        { id: "hoang-thao", side: "nam-han", kind: "chu-tuong", label: "Hoằng Tháo", at: [106.8165, 20.8282], approx: true },
      ],
      moves: [
        {
          // Thuyền nhẹ đã ra tới cửa biển khiêu chiến; giả thua chạy vào theo phía bờ bắc của luồng.
          id: "dv-gia-thua",
          side: "dai-viet",
          kind: "rut",
          path: [
            [106.8418, 20.8065],
            [106.8363, 20.818],
            [106.8312, 20.8245],
            [106.8245, 20.8352],
            [106.81, 20.8372],
            [106.796, 20.8352],
            [106.786, 20.8365],
          ],
          approx: true,
          units: ["dv-nhe"],
        },
        {
          // Hạm đội Nam Hán đuổi theo phía bờ nam của luồng, qua bãi cọc đang chìm.
          id: "nh-duoi",
          side: "nam-han",
          kind: "tien",
          path: [
            [106.87, 20.776],
            [106.8545, 20.7865],
            [106.8355, 20.799],
            [106.8333, 20.808],
            [106.8293, 20.8185],
            [106.8255, 20.8235],
            [106.815, 20.8282],
            [106.8045, 20.8272],
          ],
          approx: true,
          units: ["nh-thuy", "hoang-thao"],
        },
      ],
      marks: COC_CHIM,
      sources: [TTTG, TOAN_THU, VSL, TNDS],
    },
    {
      id: "phan-cong",
      time: "Lúc nước triều rút",
      summary:
        "Triều rút nhanh, cọc nhô lên. Ngô Quyền tung quân ra đánh. Thuyền Nam Hán không kịp xoay xở, mắc cọc rồi lật; quân chết đuối quá nửa, Hoằng Tháo tử trận.",
      camera: [106.756, 20.815, 106.852, 20.853],
      units: [
        { id: "dv-thuy", side: "dai-viet", kind: "thuy", label: "Quân Ngô Quyền", at: [106.8085, 20.8365], approx: true },
        { id: "ngo-quyen", side: "dai-viet", kind: "chu-tuong", label: "Ngô Quyền", at: [106.7605, 20.8425], approx: true },
        { id: "dv-nhe", side: "dai-viet", kind: "thuy", label: "Thuyền nhẹ", at: [106.799, 20.8278], approx: true },
        { id: "nh-thuy", side: "nam-han", kind: "thuy", label: "Thủy quân Nam Hán", at: [106.8235, 20.8345], state: "tan", approx: true },
        { id: "hoang-thao", side: "nam-han", kind: "chu-tuong", label: "Hoằng Tháo tử trận", at: [106.8165, 20.8282], state: "tan", approx: true },
      ],
      moves: [
        {
          id: "dv-danh-xuong",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.768, 20.849],
            [106.7775, 20.8415],
            [106.792, 20.8372],
            [106.8085, 20.8365],
          ],
          approx: true,
          units: ["dv-thuy"],
        },
        {
          id: "dv-nhe-danh",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.787, 20.8345],
            [106.7915, 20.8305],
            [106.799, 20.8278],
          ],
          approx: true,
          units: ["dv-nhe"],
        },
        {
          // Hạm đội Nam Hán quay ra biển thì mắc vào bãi cọc vừa nhô lên.
          id: "nh-thao-chay",
          side: "nam-han",
          kind: "rut",
          path: [
            [106.8045, 20.8272],
            [106.812, 20.8318],
            [106.8235, 20.8345],
          ],
          approx: true,
          units: ["nh-thuy"],
        },
      ],
      marks: [COC_BAC, COC_NAM],
      sources: [TTTG, TOAN_THU, VSL, TNDS, CUONG_MUC],
    },
    {
      id: "ket-cuc",
      time: "Sau trận, cuối năm 938",
      summary:
        "Nghe tin con chết, vua Nam Hán khóc lớn, thu nhặt quân còn lại rồi rút về, từ đó bỏ ý đánh Giao Châu. Mùa xuân năm sau, Ngô Quyền xưng vương, đóng đô ở Cổ Loa.",
      camera: [106.66, 20.69, 107.08, 20.94],
      units: [
        { id: "dv-thuy", side: "dai-viet", kind: "thuy", label: "Quân Ngô Quyền giữ cửa sông", at: [106.8085, 20.8365], approx: true },
        { id: "ngo-quyen", side: "dai-viet", kind: "chu-tuong", label: "Ngô Quyền", at: [106.7605, 20.8425], approx: true },
        { id: "nh-thuy", side: "nam-han", kind: "thuy", label: "Tàn quân Nam Hán", at: [106.965, 20.735], state: "tan", approx: true },
      ],
      moves: [
        {
          id: "nh-rut-ve",
          side: "nam-han",
          kind: "rut",
          path: [
            [106.8235, 20.8345],
            [106.8305, 20.8245],
            [106.8365, 20.812],
            [106.8385, 20.797],
            [106.86, 20.775],
            [106.91, 20.752],
            [106.965, 20.735],
          ],
          approx: true,
          units: ["nh-thuy"],
        },
      ],
      marks: [COC_BAC, COC_NAM],
      sources: [TTTG, TOAN_THU, TNDS],
    },
  ],
};

export default battle;
