import type { BattleData, Mark, Source } from "@/lib/saBan/types";

// Sa bàn trận Chi Lăng – Xương Giang năm 1427. Bản để duyệt: docs/sa-ban/chi-lang-xuong-giang-1427.md (cùng mã giai đoạn, cùng nguồn).
// Các ải, thành có thật; chỗ đứng và đường đi của từng đạo quân là ước đoán (approx).

const TOAN_THU: Source = { work: "Đại Việt sử ký toàn thư", at: "Bản kỷ, quyển 10" };
const CUONG_MUC: Source = { work: "Khâm định Việt sử thông giám cương mục", at: "Chính biên, quyển 14" };
const CAO: Source = { work: "Bình Ngô đại cáo (Nguyễn Trãi)", at: "bản chép trong Toàn thư, Bản kỷ, quyển 10" };
const MINH_SU: Source = { work: "Minh sử", at: "quyển 154, Liễu Thăng truyện; quyển 321, An Nam truyện" };
const KHAO_SAT: Source = {
  work: "Phan Huy Lê và cộng sự",
  at: "Một số trận quyết chiến chiến lược trong lịch sử dân tộc, chương 4 (khảo sát thực địa)",
};
const KY_YEU: Source = {
  work: "Kỷ yếu hội thảo Khu di tích lịch sử Chi Lăng",
  at: "bài Nguyễn Văn Cường (các núi, cửa ải, di tích)",
};

const THANH: Mark = { id: "thanh-xuong-giang", kind: "thanh", at: [106.215, 21.2914], label: "Thành Xương Giang", approx: false };
const AI_LUU: Mark = { id: "ai-luu", kind: "don", at: [106.635, 21.6925], label: "Ải Lưu", approx: true };

const battle: BattleData = {
  id: "chi-lang-xuong-giang-1427",
  base: "chi-lang",
  sides: [
    { id: "lam-son", name: "Nghĩa quân Lam Sơn", tone: "son" },
    { id: "minh", name: "Quân Minh", tone: "cham" },
  ],
  // Tên đất: "at" là chỗ đặt chữ, không phải tâm ngọn núi.
  places: [
    { id: "song-xuong-giang", name: "Sông Xương Giang", at: [106.1945, 21.2785], kind: "song" },
    { id: "ai-chi-lang", name: "Ải Chi Lăng", at: [106.5325, 21.6045], kind: "vung" },
    { id: "ma-yen", name: "Núi Mã Yên", at: [106.5262, 21.5846], kind: "nui" },
    { id: "quy-mon", name: "Quỷ Môn quan", at: [106.5335, 21.6212], kind: "nui" },
    { id: "song-thuong", name: "Sông Thương", at: [106.5425, 21.6305], kind: "song" },
    { id: "pho-cat", name: "Phố Cát", at: [106.2765, 21.3335], kind: "vung" },
  ],
  oldGeo: [
    {
      id: "dong-lay",
      kind: "dam-lay",
      label: "Đồng lầy",
      ring: [
        [106.5238, 21.5898],
        [106.5234, 21.5928],
        [106.5252, 21.5962],
        [106.5292, 21.5965],
        [106.5312, 21.5932],
        [106.5305, 21.5893],
        [106.5278, 21.5878],
        [106.5256, 21.5882],
      ],
      labelAt: [106.5325, 21.5896],
      source: "Minh sử q.154: Liễu Thăng qua cầu, cầu hỏng, sa xuống bùn; Phan Huy Lê và cộng sự: ruộng quanh chân núi Mã Yên có tên Nà Pung, Nà Lúm, nghĩa là đồng lầy, đồng thụt",
    },
  ],
  geoNote:
    "Núi vẽ theo độ cao đo ngày nay, gần như không khác năm 1427. Sông vẽ theo lòng sông ngày nay, bỏ các hồ chứa đắp sau này. Khúc sông Thương chảy qua thành Xương Giang thời ấy gọi là sông Xương Giang.",
  stages: [
    {
      id: "ha-thanh",
      time: "Ngày 8 tháng 9 năm 1427",
      summary:
        "Thành Xương Giang chắn đường từ Quảng Tây về Đông Quan. Bị vây hơn 6 tháng, Kim Dận, Lý Nhậm vẫn cố giữ chờ viện binh. Trần Nguyên Hãn, Lê Sát cho đào đường ngầm, bắn tên lửa, đánh cả bốn mặt, hạ thành trước khi viện binh tới 10 ngày.",
      camera: [106.178, 21.2625, 106.2525, 21.3135],
      units: [
        { id: "nguyen-han", side: "lam-son", kind: "bo", label: "Quân Trần Nguyên Hãn", at: [106.2125, 21.2815], approx: true },
        { id: "le-sat", side: "lam-son", kind: "bo", label: "Quân Lê Sát", at: [106.2165, 21.3005], approx: true },
        { id: "le-ly", side: "lam-son", kind: "bo", label: "Quân Lê Lý", at: [106.2035, 21.2925], approx: true },
        { id: "kim-dan", side: "minh", kind: "chu-tuong", label: "Kim Dận, Lý Nhậm", at: [106.2205, 21.2916], state: "tan", approx: false },
      ],
      moves: [
        {
          id: "danh-bac",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2235, 21.3125],
            [106.2195, 21.307],
            [106.2165, 21.3005],
          ],
          approx: true,
          units: ["le-sat"],
        },
        {
          id: "danh-tay",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.1895, 21.2985],
            [106.1965, 21.295],
            [106.2035, 21.2925],
          ],
          approx: true,
          units: ["le-ly"],
        },
        {
          id: "danh-nam",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2085, 21.2695],
            [106.2112, 21.2755],
            [106.2125, 21.2815],
          ],
          approx: true,
          units: ["nguyen-han"],
        },
        {
          id: "danh-dong",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2485, 21.285],
            [106.2395, 21.2878],
            [106.2315, 21.2898],
          ],
          approx: true,
        },
      ],
      marks: [THANH],
      sources: [TOAN_THU, CUONG_MUC, KHAO_SAT],
    },
    {
      id: "nhu-dich",
      time: "Ngày 18 đến ngày 20 tháng 9",
      summary:
        "Liễu Thăng đem hơn 10 vạn quân đánh vào ải Pha Lũy. Trần Lựu lui về ải Lưu rồi về Chi Lăng, mỗi chặng đánh một trận rồi bỏ. Quân Minh thừa thắng tiến theo. Ở Chi Lăng, Lê Sát, Lưu Nhân Chú đã phục sẵn 1 vạn quân và 5 voi.",
      camera: [106.53, 21.6, 106.81, 21.985],
      units: [
        { id: "tran-luu", side: "lam-son", kind: "bo", label: "Quân Trần Lựu", at: [106.5745, 21.652], approx: true },
        { id: "le-sat", side: "lam-son", kind: "bo", label: "Phục binh Lê Sát, Lưu Nhân Chú", at: [106.541, 21.606], state: "an", approx: true },
        { id: "minh-bo", side: "minh", kind: "bo", label: "Quân Minh", at: [106.674, 21.722], approx: true },
        { id: "lieu-thang", side: "minh", kind: "chu-tuong", label: "Liễu Thăng", at: [106.7345, 21.792], approx: true },
      ],
      moves: [
        {
          // Đường cái quan cũ: Pha Lũy, Khâu Ôn, ải Lưu, Chi Lăng. Hai mũi tên cùng đi một đường, vẽ lệch nhau cho dễ nhìn.
          id: "tran-luu-lui",
          side: "lam-son",
          kind: "rut",
          path: [
            [106.701, 21.955],
            [106.703, 21.905],
            [106.716, 21.846],
            [106.697, 21.795],
            [106.655, 21.75],
            [106.616, 21.714],
            [106.592, 21.685],
            [106.5745, 21.652],
          ],
          approx: true,
          units: ["tran-luu"],
        },
        {
          id: "minh-tien",
          side: "minh",
          kind: "tien",
          path: [
            [106.729, 21.998],
            [106.728, 21.945],
            [106.736, 21.89],
            [106.748, 21.843],
            [106.737, 21.795],
            [106.71, 21.757],
            [106.674, 21.722],
          ],
          approx: true,
          units: ["minh-bo", "lieu-thang"],
        },
      ],
      marks: [
        { id: "pha-luy", kind: "don", at: [106.7115, 21.9731], label: "Ải Pha Lũy", approx: false },
        { id: "khau-on", kind: "thanh", at: [106.786, 21.83], label: "Khâu Ôn", approx: true },
        AI_LUU,
      ],
      sources: [TOAN_THU, CUONG_MUC, KHAO_SAT],
    },
    {
      id: "chi-lang",
      time: "Ngày 20 tháng 9",
      summary:
        "Trần Lựu ra đánh rồi giả thua chạy. Liễu Thăng dẫn hơn trăm kỵ binh đuổi vào ải, bỏ xa đại quân. Tới chân núi Mã Yên thì cầu hỏng, ngựa sa bùn. Phục binh bốn mặt nổi dậy chém Liễu Thăng, diệt hơn 1 vạn quân Minh.",
      camera: [106.5075, 21.5775, 106.5645, 21.6335],
      units: [
        { id: "tran-luu", side: "lam-son", kind: "bo", label: "Quân Trần Lựu", at: [106.5168, 21.5815], approx: true },
        { id: "le-sat", side: "lam-son", kind: "bo", label: "Quân Lê Sát", at: [106.5365, 21.5962], approx: true },
        { id: "nhan-chu", side: "lam-son", kind: "bo", label: "Quân Lưu Nhân Chú", at: [106.5195, 21.5985], approx: true },
        { id: "voi-5", side: "lam-son", kind: "tuong", label: "5 voi chiến", at: [106.5375, 21.5872], approx: true },
        { id: "phuc-bac", side: "lam-son", kind: "bo", label: "Phục binh phía bắc", at: [106.551, 21.6152], approx: true },
        { id: "lieu-thang", side: "minh", kind: "chu-tuong", label: "Liễu Thăng bị chém", at: [106.5268, 21.5915], state: "tan", approx: true },
        { id: "minh-ky", side: "minh", kind: "ky", label: "Kỵ binh Minh", at: [106.5352, 21.6058], state: "tan", approx: true },
        { id: "minh-bo", side: "minh", kind: "bo", label: "Đại quân Minh", at: [106.5545, 21.629], approx: true },
      ],
      moves: [
        {
          id: "tran-luu-gia-thua",
          side: "lam-son",
          kind: "rut",
          path: [
            [106.5372, 21.6145],
            [106.5308, 21.6075],
            [106.5255, 21.6015],
            [106.5218, 21.592],
            [106.5168, 21.5815],
          ],
          approx: true,
          units: ["tran-luu"],
        },
        {
          id: "lieu-thang-duoi",
          side: "minh",
          kind: "tien",
          path: [
            [106.5505, 21.627],
            [106.5432, 21.6196],
            [106.5392, 21.6118],
            [106.5338, 21.6035],
            [106.5298, 21.5972],
            [106.5268, 21.5915],
          ],
          approx: true,
          units: ["lieu-thang", "minh-ky"],
        },
        {
          id: "le-sat-danh",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.5495, 21.6005],
            [106.5435, 21.5985],
            [106.5365, 21.5962],
          ],
          approx: true,
          units: ["le-sat"],
        },
        {
          id: "nhan-chu-danh",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.511, 21.6045],
            [106.515, 21.6018],
            [106.5195, 21.5985],
          ],
          approx: true,
          units: ["nhan-chu"],
        },
        {
          id: "voi-danh",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.5495, 21.5862],
            [106.5438, 21.5865],
            [106.5375, 21.5872],
          ],
          approx: true,
          units: ["voi-5"],
        },
        {
          id: "chan-cua-bac",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.5635, 21.6118],
            [106.5575, 21.6138],
            [106.551, 21.6152],
          ],
          approx: true,
          units: ["phuc-bac"],
        },
      ],
      marks: [],
      sources: [TOAN_THU, CUONG_MUC, MINH_SU, KHAO_SAT, KY_YEU],
    },
    {
      id: "truy-kich",
      time: "Ngày 25 đến ngày 28 tháng 9",
      summary:
        "Quân Minh cố tiến về Xương Giang. Ngày 25, Lê Lý, Lê Văn An đem 3 vạn quân tới, cùng Lê Sát, Lưu Nhân Chú đánh lớn ở Cần Trạm, giết Lương Minh. Ngày 28, Lý Khánh tự vẫn. Thôi Tụ, Hoàng Phúc dẫn quân đi tiếp, mất thêm hơn 2 vạn người.",
      camera: [106.2, 21.2835, 106.42, 21.494],
      units: [
        { id: "le-sat", side: "lam-son", kind: "bo", label: "Quân Lê Sát, Lưu Nhân Chú", at: [106.347, 21.4555], approx: true },
        { id: "le-ly", side: "lam-son", kind: "bo", label: "Quân Lê Lý, Lê Văn An", at: [106.271, 21.397], approx: true },
        { id: "luong-minh", side: "minh", kind: "chu-tuong", label: "Lương Minh tử trận", at: [106.3475, 21.4265], state: "tan", approx: true },
        { id: "ly-khanh", side: "minh", kind: "chu-tuong", label: "Lý Khánh tự vẫn", at: [106.2945, 21.359], state: "tan", approx: true },
        { id: "minh-bo", side: "minh", kind: "bo", label: "Quân Thôi Tụ, Hoàng Phúc", at: [106.2575, 21.318], approx: true },
      ],
      moves: [
        {
          // Đường cái quan cũ: Chi Lăng, Cần Trạm, Phố Cát, Xương Giang.
          id: "minh-co-tien",
          side: "minh",
          kind: "tien",
          path: [
            [106.505, 21.5675],
            [106.4835, 21.545],
            [106.434, 21.506],
            [106.389, 21.46],
            [106.3475, 21.4265],
            [106.302, 21.369],
            [106.2785, 21.338],
            [106.2575, 21.318],
          ],
          approx: true,
          units: ["minh-bo"],
        },
        {
          id: "le-sat-duoi",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.484, 21.571],
            [106.451, 21.547],
            [106.398, 21.505],
            [106.347, 21.4555],
          ],
          approx: true,
          units: ["le-sat"],
        },
        {
          id: "le-ly-danh",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2235, 21.3585],
            [106.2405, 21.382],
            [106.271, 21.397],
          ],
          approx: true,
          units: ["le-ly"],
        },
      ],
      marks: [{ id: "can-tram", kind: "don", at: [106.3065, 21.416], label: "Cần Trạm", approx: false }, THANH],
      sources: [TOAN_THU, CUONG_MUC, CAO, KHAO_SAT],
    },
    {
      id: "xuong-giang",
      time: "Tháng 10, trận cuối ngày 15",
      summary:
        "Tới nơi mới biết thành đã mất, Thôi Tụ, Hoàng Phúc đắp lũy giữa đồng để giữ. Quân Lam Sơn vây bốn mặt, cắt lương. Ngày 15, quân Thiết đột và voi cùng các đạo đánh vào: hơn 5 vạn quân Minh chết, 3 vạn bị bắt. Mộc Thạnh ở Lê Hoa nghe tin bỏ chạy.",
      camera: [106.19, 21.2815, 106.289, 21.344],
      units: [
        { id: "nguyen-han", side: "lam-son", kind: "bo", label: "Quân Trần Nguyên Hãn", at: [106.2295, 21.2878], approx: true },
        { id: "thiet-dot", side: "lam-son", kind: "tuong", label: "Thiết đột và 4 voi", at: [106.2342, 21.2992], approx: true },
        { id: "le-ly", side: "lam-son", kind: "bo", label: "Quân Lê Lý, Lê Văn An", at: [106.2715, 21.3042], approx: true },
        { id: "le-sat", side: "lam-son", kind: "bo", label: "Quân Lê Sát, Lưu Nhân Chú", at: [106.2575, 21.3288], approx: true },
        { id: "giu-song", side: "lam-son", kind: "bo", label: "Quân giữ tả ngạn", at: [106.2205, 21.3224], approx: true },
        { id: "minh-bo", side: "minh", kind: "bo", label: "Quân Minh", at: [106.2375, 21.3112], state: "tan", approx: true },
        { id: "thoi-tu", side: "minh", kind: "chu-tuong", label: "Thôi Tụ, Hoàng Phúc", at: [106.2495, 21.3105], state: "tan", approx: true },
      ],
      moves: [
        {
          id: "danh-tu-bac",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.27, 21.3435],
            [106.264, 21.3366],
            [106.2575, 21.3288],
          ],
          approx: true,
          units: ["le-sat"],
        },
        {
          id: "danh-tu-dong",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2885, 21.2965],
            [106.2805, 21.3012],
            [106.2715, 21.3042],
          ],
          approx: true,
          units: ["le-ly"],
        },
        {
          id: "danh-tu-tay",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.1985, 21.3306],
            [106.2092, 21.3268],
            [106.2205, 21.3224],
          ],
          approx: true,
          units: ["giu-song"],
        },
        {
          id: "danh-tu-nam",
          side: "lam-son",
          kind: "tien",
          path: [
            [106.2175, 21.2945],
            [106.2255, 21.2962],
            [106.2342, 21.2992],
          ],
          approx: true,
          units: ["thiet-dot"],
        },
      ],
      marks: [THANH, { id: "luy-minh", kind: "don", at: [106.2435, 21.3095], label: "Lũy quân Minh", approx: true }],
      sources: [TOAN_THU, CUONG_MUC, CAO, MINH_SU, KHAO_SAT],
    },
  ],
};

export default battle;
