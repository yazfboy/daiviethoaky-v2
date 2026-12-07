import type { BattleData, Mark, Source } from "@/lib/saBan/types";

// Sa bàn trận Bạch Đằng năm 1288. Bản để duyệt: docs/sa-ban/bach-dang-1288.md (cùng mã giai đoạn, cùng nguồn).
// Vị trí ba bãi cọc lấy theo khảo cổ; đường đi và chỗ đứng của từng đạo quân là ước đoán (approx).

const TOAN_THU: Source = { work: "Đại Việt sử ký toàn thư", at: "Bản kỷ, quyển 5" };
const CUONG_MUC: Source = { work: "Khâm định Việt sử thông giám cương mục", at: "Chính biên, quyển 8" };
const ANCL: Source = { work: "An Nam chí lược", at: "quyển 4" };
const NGUYEN_SU: Source = { work: "Nguyên sử", at: "quyển 209, An Nam truyện" };
const PHAN_TIEP: Source = { work: "Nguyên sử", at: "quyển 166, Phàn Tiếp truyện" };
const HANH_TRANG: Source = { work: "Hành trạng Phàn Tiếp (Phó Nhược Kim)", at: "Phó Dữ Lệ văn tập, quyển 9" };
const DIA_CHAT: Source = {
  work: "Trần Tân Văn và cộng sự (2023)",
  at: "Tạp chí Môi trường, bản tiếng Anh, số IV/2023 (bãi cọc, lòng sông năm 1288)",
};
const THIEN_LIEU: Source = {
  work: "Vũ Văn Quân và cộng sự (2021)",
  at: "Tạp chí Khoa học Đại học Hạ Long, số 01/2021 (đường rút của quân Nguyên, chỗ đóng của hai vua)",
};
const DI_TICH: Source = {
  work: "Truyền thuyết bến đò Rừng",
  at: "đền Trần Hưng Đạo, miếu Vua Bà ở Yên Giang (chỗ đứng của Trần Hưng Đạo)",
};

/** Ba bãi cọc khảo cổ. Vị trí Yên Giang chắc chắn; phạm vi cả ba và vị trí Vạn Muối, Má Ngựa gần đúng. */
const YEN_GIANG: Mark = {
  id: "coc-yen-giang",
  kind: "coc",
  area: [
    [106.7825, 20.9378],
    [106.7885, 20.938],
    [106.7885, 20.934],
    [106.7825, 20.9338],
  ],
  label: "Bãi cọc Yên Giang",
  approx: true,
};
const VAN_MUOI: Mark = {
  id: "coc-van-muoi",
  kind: "coc",
  area: [
    [106.7845, 20.9092],
    [106.7925, 20.9092],
    [106.7925, 20.9025],
    [106.7845, 20.9025],
  ],
  label: "Bãi cọc Đồng Vạn Muối",
  approx: true,
};
const MA_NGUA: Mark = {
  id: "coc-ma-ngua",
  kind: "coc",
  area: [
    [106.784, 20.9],
    [106.792, 20.9],
    [106.792, 20.8935],
    [106.784, 20.8935],
  ],
  label: "Bãi cọc Đồng Má Ngựa",
  approx: true,
};
const COC = [YEN_GIANG, VAN_MUOI, MA_NGUA];
/** Lúc triều lên: cọc chìm dưới nước, vẽ nhạt. */
const COC_CHIM = COC.map((m) => ({ ...m, state: "chim" as const }));

const battle: BattleData = {
  id: "bach-dang-1288",
  base: "bach-dang",
  sides: [
    { id: "dai-viet", name: "Quân nhà Trần", tone: "son" },
    { id: "nguyen", name: "Quân Nguyên", tone: "cham" },
  ],
  places: [
    { id: "song-da-bac", name: "Sông Đá Bạc", at: [106.69, 21.0115], kind: "song" },
    { id: "song-gia", name: "Sông Giá", at: [106.69, 20.9595], kind: "song" },
    { id: "song-bach-dang", name: "Sông Bạch Đằng", at: [106.7585, 20.9235], kind: "song" },
    { id: "song-chanh", name: "Sông Chanh", at: [106.8145, 20.9315], kind: "song" },
    { id: "truc-dong", name: "Trúc Động", at: [106.6385, 20.9905], kind: "vung" },
    { id: "trang-kenh", name: "Tràng Kênh", at: [106.7585, 20.964], kind: "nui" },
  ],
  oldGeo: [
    {
      id: "ha-nam",
      kind: "bai-trieu",
      label: "Bãi triều, nay là đảo Hà Nam",
      shape: "dao-ha-nam",
      labelAt: [106.8125, 20.9115],
      source: "Báo Nhân Dân, báo Lao Động: vùng đảo Hà Nam được quai đê lấn biển từ năm 1434",
    },
    {
      id: "song-chanh-cu",
      kind: "mat-nuoc",
      label: "Lòng sông Chanh thời ấy",
      ring: [
        [106.7738, 20.9352],
        [106.779, 20.9392],
        [106.787, 20.9398],
        [106.796, 20.9372],
        [106.801, 20.9345],
        [106.798, 20.9327],
        [106.79, 20.9342],
        [106.78, 20.934],
        [106.7745, 20.9335],
      ],
      labelAt: [106.795, 20.941],
      source: "Trần Tân Văn và cộng sự (2023): bãi cọc Yên Giang nằm trên lòng sông Chanh cũ, lệch về phía bắc so với nay",
    },
  ],
  geoNote:
    "Bờ sông vẽ theo ngày nay. Năm 1288 mực nước biển thấp hơn nay chừng 0,5 m, vùng đảo Hà Nam còn là bãi triều, nhiều luồng nhỏ đan giữa các cồn; lòng sông năm ấy chưa dựng lại được đầy đủ.",
  stages: [
    {
      id: "lui-quan",
      time: "Đầu tháng 3 năm 1288",
      summary:
        "Hết lương, Thoát Hoan ở Vạn Kiếp cho Ô Mã Nhi, Phàn Tiếp đem thủy quân về trước theo đường sông. Kỵ binh hộ tống gặp cầu bị phá, phải quay lại. Ngày 7, quân Trần đánh ở Trúc Động, bị đẩy lui.",
      camera: [106.575, 20.94, 106.785, 21.055],
      units: [
        { id: "nguyen-thuy", side: "nguyen", kind: "thuy", label: "Thủy quân Ô Mã Nhi, Phàn Tiếp", at: [106.6402, 21.0133], approx: true },
        { id: "tran-truc-dong", side: "dai-viet", kind: "thuy", label: "Quân Trần ở Trúc Động", at: [106.6312, 20.9819], approx: true },
        // Núi Thiên Liêu, Yên Đức: Vũ Văn Quân và cộng sự (2021) cho là đại bản doanh của hai vua.
        { id: "hai-vua-dong", side: "dai-viet", kind: "chu-tuong", label: "Hai vua Trần", at: [106.6235, 21.0272], state: "an", approx: true },
      ],
      moves: [
        {
          // Từ Vạn Kiếp theo sông Kinh Thầy, sông La xuống Đá Bạc (Vũ Văn Quân và cộng sự 2021); sử cũ không ghi nhánh sông.
          id: "nguyen-xuong",
          side: "nguyen",
          kind: "rut",
          path: [
            [106.5892, 21.0471],
            [106.5955, 21.0405],
            [106.6027, 21.0378],
            [106.6087, 21.0306],
            [106.6094, 21.0238],
            [106.6113, 21.0202],
            [106.6163, 21.0186],
            [106.6247, 21.0118],
            [106.6348, 21.0116],
            [106.6402, 21.0133],
          ],
          approx: true,
          units: ["nguyen-thuy"],
        },
        {
          id: "tran-lui-truc-dong",
          side: "dai-viet",
          kind: "rut",
          path: [
            [106.6219, 21.0045],
            [106.6221, 21.0002],
            [106.6263, 20.9939],
            [106.6282, 20.9883],
            [106.6312, 20.9819],
          ],
          approx: true,
          units: ["tran-truc-dong"],
        },
      ],
      marks: [],
      sources: [ANCL, HANH_TRANG, NGUYEN_SU, CUONG_MUC, THIEN_LIEU],
    },
    {
      id: "cam-coc",
      time: "Trước ngày 8 tháng 3",
      summary:
        "Biết quân Nguyên sắp rút, Trần Hưng Đạo cho đóng cọc trước ở sông Bạch Đằng, phủ cỏ lên trên để che mắt giặc. Khảo cổ tìm thấy ba bãi cọc ở cửa sông Chanh, sông Rút và sông Kênh.",
      camera: [106.745, 20.885, 106.835, 20.957],
      units: [
        { id: "hung-dao", side: "dai-viet", kind: "chu-tuong", label: "Trần Hưng Đạo", at: [106.7782, 20.9462], approx: true },
        { id: "tran-bo-ta", side: "dai-viet", kind: "bo", label: "Quân bờ bắc", at: [106.7955, 20.9445], state: "an", approx: true },
        { id: "tran-bo-huu", side: "dai-viet", kind: "bo", label: "Quân bờ tây", at: [106.759, 20.9325], state: "an", approx: true },
      ],
      moves: [],
      marks: COC,
      sources: [TOAN_THU, CUONG_MUC, DIA_CHAT, DI_TICH],
    },
    {
      id: "nhu-dich",
      time: "Ngày 8 tháng 3, lúc nước triều lên",
      summary:
        "Thủy quân Nguyên theo sông Đá Bạc vào Bạch Đằng. Nhân lúc triều lên, thuyền nhẹ nhà Trần ra khiêu chiến rồi giả thua. Ô Mã Nhi dốc quân đuổi theo, vào giữa vùng sông đã cắm cọc.",
      camera: [106.745, 20.893, 106.82, 20.972],
      units: [
        { id: "hung-dao", side: "dai-viet", kind: "chu-tuong", label: "Trần Hưng Đạo", at: [106.7782, 20.9462], approx: true },
        { id: "tran-bo-ta", side: "dai-viet", kind: "bo", label: "Quân bờ bắc", at: [106.7955, 20.9445], state: "an", approx: true },
        { id: "tran-bo-huu", side: "dai-viet", kind: "bo", label: "Quân bờ tây", at: [106.759, 20.9325], state: "an", approx: true },
        { id: "tran-nhe", side: "dai-viet", kind: "thuy", label: "Thuyền nhẹ nhà Trần", at: [106.765, 20.9015], approx: true },
        { id: "nguyen-thuy", side: "nguyen", kind: "thuy", label: "Thủy quân Nguyên", at: [106.7708, 20.9175], approx: true },
        { id: "o-ma-nhi", side: "nguyen", kind: "chu-tuong", label: "Ô Mã Nhi", at: [106.7714, 20.9315], approx: true },
      ],
      moves: [
        {
          // Thuyền nhẹ giả thua, chạy dọc phía bờ tây sông Bạch Đằng.
          id: "tran-gia-thua",
          side: "dai-viet",
          kind: "rut",
          path: [
            [106.7676, 20.962],
            [106.7684, 20.9416],
            [106.769, 20.9227],
            [106.7682, 20.9135],
            [106.7668, 20.9082],
            [106.765, 20.9015],
          ],
          approx: true,
          units: ["tran-nhe"],
        },
        {
          id: "nguyen-duoi",
          side: "nguyen",
          kind: "tien",
          path: [
            [106.7455, 20.9966],
            [106.7599, 20.9876],
            [106.7668, 20.9784],
            [106.7707, 20.962],
            [106.7718, 20.9416],
            [106.7712, 20.926],
            [106.7708, 20.9175],
          ],
          approx: true,
          units: ["nguyen-thuy", "o-ma-nhi"],
        },
      ],
      marks: COC_CHIM,
      sources: [TOAN_THU, CUONG_MUC, ANCL, HANH_TRANG],
    },
    {
      id: "phan-cong",
      time: "Cùng ngày, lúc nước rút",
      summary:
        "Nước rút nhanh. Nguyễn Khoái đem quân Thánh Dực đánh lại; hai vua đem đại quân tới sau lưng giặc; bộ binh hai bờ cùng đánh. Thuyền Nguyên chạy vào các cửa sông nhánh, mắc cọc lật úp. Phàn Tiếp bị thương, bị bắt.",
      camera: [106.748, 20.8995, 106.812, 20.9635],
      units: [
        { id: "hung-dao", side: "dai-viet", kind: "chu-tuong", label: "Trần Hưng Đạo", at: [106.7782, 20.9462], approx: true },
        { id: "hai-vua", side: "dai-viet", kind: "thuy", label: "Đại quân hai vua", at: [106.7706, 20.9545], approx: true },
        { id: "tran-thuy", side: "dai-viet", kind: "thuy", label: "Quân Nguyễn Khoái", at: [106.7655, 20.9437], approx: true },
        { id: "tran-nhe", side: "dai-viet", kind: "thuy", label: "Thuyền nhẹ nhà Trần", at: [106.7693, 20.911], approx: true },
        { id: "tran-bo-ta", side: "dai-viet", kind: "bo", label: "Quân bờ bắc", at: [106.7928, 20.9415], approx: true },
        { id: "tran-bo-huu", side: "dai-viet", kind: "bo", label: "Quân bờ tây", at: [106.762, 20.927], approx: true },
        { id: "nguyen-thuy", side: "nguyen", kind: "thuy", label: "Thuyền Ô Mã Nhi", at: [106.7838, 20.9362], state: "tan", approx: true },
        { id: "nguyen-thuy-2", side: "nguyen", kind: "thuy", label: "Thuyền Phàn Tiếp", at: [106.7862, 20.9062], state: "tan", approx: true },
      ],
      moves: [
        {
          id: "hai-vua-toi",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.7599, 20.9876],
            [106.7664, 20.9784],
            [106.7697, 20.965],
            [106.7706, 20.9545],
          ],
          approx: true,
          units: ["hai-vua"],
        },
        {
          id: "nguyen-khoai-danh",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.742, 20.948],
            [106.7531, 20.9472],
            [106.7655, 20.9437],
          ],
          approx: true,
          units: ["tran-thuy"],
        },
        {
          id: "tran-nhe-danh",
          side: "dai-viet",
          kind: "tien",
          path: [
            [106.765, 20.9015],
            [106.7668, 20.9055],
            [106.7693, 20.911],
          ],
          approx: true,
          units: ["tran-nhe"],
        },
        {
          // Ô Mã Nhi gom thuyền chạy, một phần rẽ vào cửa sông Chanh thì vướng bãi cọc Yên Giang.
          id: "nguyen-chay-chanh",
          side: "nguyen",
          kind: "rut",
          path: [
            [106.7712, 20.921],
            [106.773, 20.9318],
            [106.7775, 20.9362],
            [106.7838, 20.9362],
          ],
          approx: true,
          units: ["nguyen-thuy"],
        },
        {
          // Phần khác rẽ vào cửa sông Rút thì vướng bãi cọc Đồng Vạn Muối.
          id: "nguyen-chay-rut",
          side: "nguyen",
          kind: "rut",
          path: [
            [106.7706, 20.919],
            [106.7722, 20.912],
            [106.7752, 20.9077],
            [106.781, 20.9071],
            [106.7862, 20.9062],
          ],
          approx: true,
          units: ["nguyen-thuy-2"],
        },
      ],
      // Má Ngựa không có thuyền nào mắc trong sơ đồ: giữ ký hiệu, bớt chữ cho đỡ chật.
      marks: [YEN_GIANG, VAN_MUOI, { ...MA_NGUA, label: undefined }],
      sources: [TOAN_THU, CUONG_MUC, HANH_TRANG, PHAN_TIEP, THIEN_LIEU],
    },
    {
      id: "ket-cuc",
      time: "Sau trận, giữa tháng 3 năm 1288",
      summary:
        "Quân Trần lấy được hơn 400 thuyền. Đỗ Hành bắt Ô Mã Nhi, Tích Lệ Cơ Ngọc dâng lên Thượng hoàng. Đạo quân bộ của Thoát Hoan bị đánh ở ải Nội Bàng, phải theo lối tắt chạy về Tư Minh. Ngày 17, hai vua dâng tù binh ở Chiêu Lăng.",
      camera: [106.754, 20.915, 106.806, 20.9565],
      units: [
        { id: "hung-dao", side: "dai-viet", kind: "chu-tuong", label: "Trần Hưng Đạo", at: [106.7782, 20.9462], approx: true },
        { id: "hai-vua", side: "dai-viet", kind: "thuy", label: "Đại quân hai vua", at: [106.7706, 20.928], approx: true },
        { id: "nguyen-thuy", side: "nguyen", kind: "thuy", label: "Thuyền Nguyên bị bắt", at: [106.7838, 20.9362], state: "tan", approx: true },
        { id: "o-ma-nhi", side: "nguyen", kind: "chu-tuong", label: "Ô Mã Nhi bị bắt", at: [106.7762, 20.9357], state: "tan", approx: true },
      ],
      moves: [],
      marks: COC,
      sources: [TOAN_THU, CUONG_MUC, NGUYEN_SU],
    },
  ],
};

export default battle;
