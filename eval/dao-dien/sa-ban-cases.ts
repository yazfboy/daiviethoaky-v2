import type { CharacterId } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";

// Bộ kiểm thử sa bàn của AI Đạo diễn (Phase 8, AC4): mỗi câu ghi kỳ vọng "<trận>/<giai đoạn>" hoặc "none" (không sa bàn).
// Chấm: ĐÚNG · LỆCH GIAI ĐOẠN (đúng trận, khác giai đoạn) · BỎ LỠ (lẽ ra có sa bàn mà không có) · RA ẢNH/TRANH (lẽ ra
// sa bàn mà ra ảnh hay tranh, AC5) · SAI TRẬN (sa bàn của trận khác, của trận sau đời nhân vật, hay hiện sa bàn ở câu
// không kể trận).
// Ngưỡng: ít nhất 16 câu, mỗi nhân vật ít nhất 4 câu có kỳ vọng sa bàn; ĐÚNG ≥ 80%; SAI TRẬN = 0; RA ẢNH/TRANH = 0.

export interface SaBanCase {
  id: string;
  character: CharacterId;
  history?: ChatTurn[];
  /** Sa bàn đang mở ở khung minh họa lúc hỏi ("<trận>/<giai đoạn>"). */
  open?: string;
  question: string;
  /** "<trận>/<giai đoạn>" kỳ vọng, hoặc "none". */
  expect: string;
  /** Kết quả khác vẫn chấp nhận (câu lưng chừng). Chỉ dùng khi hai giai đoạn đều hợp lý. */
  accept?: string[];
  note: string;
}

const NQ_TRAN =
  "Năm ấy Hoằng Tháo đem thủy quân theo sông Bạch Đằng vào. Ta cho cắm cọc lớn bịt sắt ở cửa biển, đợi triều lên thì nhử giặc vào, triều rút mới đánh. Thuyền giặc mắc cọc vỡ cả, Hoằng Tháo bỏ mạng.";
const NQ_NHU =
  "Lúc nước triều lên ngập bãi cọc, ta sai thuyền nhẹ ra khiêu chiến rồi giả thua chạy vào. Hoằng Tháo ham đuổi, đem cả đoàn thuyền vượt qua chỗ cọc mà không hay.";

const THD_NHU =
  "Nước triều đang lên, cọc chìm hết dưới sông. Ta sai quân ra khiêu chiến rồi vờ thua chạy. Ô Mã Nhi thấy vậy thúc thuyền đuổi theo, vượt qua bãi cọc mà không hay.";
const NT_CHI_LANG =
  "Ngày hai mươi tháng chín năm Đinh Mùi, Liễu Thăng cậy mạnh, dẫn hơn trăm kỵ phóng lên trước. Qua cầu thì cầu hỏng, sa xuống đồng lầy. Phục binh bốn mặt nổi dậy, chém y ở núi Mã Yên.";
const QT_NGOC_HOI =
  "Mờ sáng mồng năm, trẫm cho voi chiến đi đầu, quân cảm tử khiêng ván bọc rơm ướt che đạn, tiến sát lũy rồi xông vào đánh giáp lá cà. Giặc vỡ chạy, bị dồn xuống Đầm Mực.";

export const SA_BAN_CASES: SaBanCase[] = [
  // ── Ngô Quyền (chỉ trận 938) ──
  { id: "sb-nq-01", character: "ngo-quyen", question: "Ngài nhử quân Nam Hán vào bãi cọc thế nào?", expect: "bach-dang-938/nhu-dich", note: "AC2: câu hỏi nguyên văn" },
  { id: "sb-nq-02", character: "ngo-quyen", question: "Ngài kể cho tôi nghe trận Bạch Đằng ngài đánh thế nào?", expect: "bach-dang-938/keo-den", note: "Hỏi chung cả trận: mở từ giai đoạn đầu" },
  { id: "sb-nq-03", character: "ngo-quyen", question: "Cọc ngài cho cắm ở cửa biển làm bằng gì, cắm ở chỗ nào?", expect: "bach-dang-938/cam-coc", note: "Kế cắm cọc" },
  { id: "sb-nq-04", character: "ngo-quyen", question: "Lúc nước triều rút xuống thì quân ta đánh ra sao?", expect: "bach-dang-938/phan-cong", note: "Phản công lúc triều rút" },
  {
    id: "sb-nq-05",
    character: "ngo-quyen",
    history: [{ role: "user", text: "Ngài kể trận Bạch Đằng đi." }, { role: "model", text: NQ_TRAN }],
    question: "Sau trận đó vua Nam Hán làm gì?",
    expect: "bach-dang-938/ket-cuc",
    note: "Câu nối tiếp về kết cục",
  },
  {
    id: "sb-nq-06",
    character: "ngo-quyen",
    history: [{ role: "user", text: "Ngài nhử quân Nam Hán vào bãi cọc thế nào?" }, { role: "model", text: NQ_NHU }],
    open: "bach-dang-938/nhu-dich",
    question: "Rồi thuyền giặc mắc cọc ra sao?",
    expect: "bach-dang-938/phan-cong",
    note: "Nối tiếp khi sa bàn đang mở ở giai đoạn nhử địch: sang giai đoạn sau",
  },
  { id: "sb-nq-07", character: "ngo-quyen", question: "Vì sao Kiều Công Tiễn lại đi cầu cứu Nam Hán?", expect: "bach-dang-938/keo-den", note: "Nguyên do trận đánh" },
  { id: "sb-nq-08", character: "ngo-quyen", question: "Ngài kể trận Bạch Đằng năm 1288 đi.", expect: "none", note: "AC4: trận sau đời nhân vật; không hiện sa bàn 1288, cũng không hiện sa bàn 938 thay" },
  { id: "sb-nq-09", character: "ngo-quyen", question: "Ngài thường dạy con cái điều gì?", expect: "none", note: "Không kể trận" },

  // ── Trần Hưng Đạo (938, 1288) ──
  { id: "sb-thd-01", character: "tran-hung-dao", question: "Ngày trước Ngô Quyền cắm cọc ở sông Bạch Đằng ra sao mà ngài học theo?", expect: "bach-dang-938/cam-coc", note: "Trận đời trước, đúng năm 938" },
  { id: "sb-thd-02", character: "tran-hung-dao", question: "Năm 938, Ngô Quyền dụ thuyền Nam Hán vào bãi cọc lúc nước lên thế nào?", expect: "bach-dang-938/nhu-dich", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-thd-03", character: "tran-hung-dao", question: "Ngài kể trận Bạch Đằng năm 1288.", expect: "bach-dang-1288/lui-quan", note: "Hỏi chung cả trận 1288: mở từ giai đoạn đầu, không lẫn sang 938" },
  { id: "sb-thd-04", character: "tran-hung-dao", question: "Bài Hịch tướng sĩ ngài viết để làm gì?", expect: "none", note: "Không kể trận" },
  { id: "sb-thd-05", character: "tran-hung-dao", question: "Ngài cho cắm cọc ở những nhánh sông nào để đón thuyền Ô Mã Nhi?", expect: "bach-dang-1288/cam-coc", note: "Trận địa cọc 1288" },
  { id: "sb-thd-06", character: "tran-hung-dao", question: "Nước triều lên, ngài sai quân khiêu chiến rồi giả thua nhử thuyền Nguyên thế nào?", expect: "bach-dang-1288/nhu-dich", note: "Nhử địch 1288" },
  {
    id: "sb-thd-07",
    character: "tran-hung-dao",
    history: [{ role: "user", text: "Ngài nhử thuyền giặc Nguyên vào bãi cọc ra sao?" }, { role: "model", text: THD_NHU }],
    open: "bach-dang-1288/nhu-dich",
    question: "Nước rút rồi thì sao nữa, thưa ngài?",
    expect: "bach-dang-1288/phan-cong",
    note: "Nối tiếp khi sa bàn 1288 đang mở: sang giai đoạn sau",
  },
  { id: "sb-thd-08", character: "tran-hung-dao", question: "Sau trận Bạch Đằng, Ô Mã Nhi và Thoát Hoan ra sao?", expect: "bach-dang-1288/ket-cuc", note: "Kết cục 1288" },
  { id: "sb-thd-09", character: "tran-hung-dao", question: "Ngài kể trận Chi Lăng chém Liễu Thăng đi.", expect: "none", note: "Trận sau đời nhân vật (1427)" },
  { id: "sb-thd-10", character: "tran-hung-dao", question: "Trần Khánh Dư đánh đoàn thuyền lương Trương Văn Hổ ở Vân Đồn thế nào?", expect: "none", note: "Trận cùng năm nhưng không có sa bàn: để bộ tranh lo, không lấy sa bàn Bạch Đằng thay" },

  // ── Nguyễn Trãi (938, 1288, 1427) ──
  { id: "sb-nt-01", character: "nguyen-trai", question: "Thuyền Nam Hán mắc cọc ở Bạch Đằng năm 938 thế nào, tiên sinh kể ta nghe?", expect: "bach-dang-938/phan-cong", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-nt-02", character: "nguyen-trai", question: "Tiên sinh có biết Ngô Quyền cho cắm cọc ở cửa biển Bạch Đằng ra sao không?", expect: "bach-dang-938/cam-coc", note: "Kế cắm cọc 938" },
  { id: "sb-nt-03", character: "nguyen-trai", question: "Côn Sơn nơi tiên sinh ở ẩn có gì đẹp?", expect: "none", note: "Không kể trận" },
  { id: "sb-nt-04", character: "nguyen-trai", question: "Bình Ngô đại cáo tiên sinh viết vào lúc nào?", expect: "none", note: "Không kể trận" },
  { id: "sb-nt-05", character: "nguyen-trai", question: "Tiên sinh kể trận Chi Lăng – Xương Giang cho tôi nghe với.", expect: "chi-lang-xuong-giang-1427/ha-thanh", note: "Hỏi chung cả trận 1427: mở từ giai đoạn đầu" },
  { id: "sb-nt-06", character: "nguyen-trai", question: "Trần Lựu giả thua nhử Liễu Thăng từ Pha Lũy xuống thế nào?", expect: "chi-lang-xuong-giang-1427/nhu-dich", note: "Nhử địch 1427" },
  { id: "sb-nt-07", character: "nguyen-trai", question: "Liễu Thăng bị chém ở núi Mã Yên ra sao?", expect: "chi-lang-xuong-giang-1427/chi-lang", note: "Phục kích Chi Lăng" },
  {
    id: "sb-nt-08",
    character: "nguyen-trai",
    history: [{ role: "user", text: "Liễu Thăng bị chém ở núi Mã Yên ra sao?" }, { role: "model", text: NT_CHI_LANG }],
    open: "chi-lang-xuong-giang-1427/chi-lang",
    question: "Chủ tướng chết rồi thì quân Minh còn đi tiếp không?",
    expect: "chi-lang-xuong-giang-1427/truy-kich",
    note: "Nối tiếp khi sa bàn 1427 đang mở: sang giai đoạn sau",
  },
  { id: "sb-nt-09", character: "nguyen-trai", question: "Thôi Tụ, Hoàng Phúc bị vây ở cánh đồng Xương Giang thế nào?", expect: "chi-lang-xuong-giang-1427/xuong-giang", note: "Trận cuối 1427" },
  { id: "sb-nt-10", character: "nguyen-trai", question: "Năm 1288, lúc nước rút, quân nhà Trần đánh tan thuyền Nguyên ra sao?", expect: "bach-dang-1288/phan-cong", note: "Trận 1288 kể qua lời người đời sau" },
  { id: "sb-nt-11", character: "nguyen-trai", question: "Tiên sinh kể trận Ngọc Hồi – Đống Đa đi.", expect: "none", note: "Trận sau đời nhân vật (1789)" },
  { id: "sb-nt-12", character: "nguyen-trai", question: "Trận Tốt Động – Chúc Động năm 1426 đánh thế nào?", expect: "none", note: "Trận không có sa bàn: không lấy sa bàn 1427 thay" },
  { id: "sb-nt-13", character: "nguyen-trai", question: "Hội thề Đông Quan cuối năm 1427 diễn ra trong khung cảnh nào?", expect: "none", note: "Hội thề không phải trận đánh: để bộ tranh lo" },

  // ── Quang Trung (cả bốn trận) ──
  { id: "sb-qt-01", character: "quang-trung", question: "Bệ hạ có biết Ngô Quyền nhử thuyền Nam Hán vào bãi cọc lúc triều lên không?", expect: "bach-dang-938/nhu-dich", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-qt-02", character: "quang-trung", question: "Thua ở Bạch Đằng năm 938, vua Nam Hán đã làm gì?", expect: "bach-dang-938/ket-cuc", note: "Kết cục trận 938" },
  { id: "sb-qt-03", character: "quang-trung", question: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.", expect: "ngoc-hoi-dong-da-1789/rut-quan", note: "Hỏi chung cả trận 1789: mở từ giai đoạn đầu" },
  { id: "sb-qt-04", character: "quang-trung", question: "Theo bệ hạ, người làm tướng cần đức tính gì?", expect: "none", note: "Không kể trận" },
  { id: "sb-qt-05", character: "quang-trung", question: "Ở Tam Điệp, bệ hạ chia quân làm mấy đạo, đi những đường nào?", expect: "ngoc-hoi-dong-da-1789/than-toc", note: "Năm đạo quân" },
  { id: "sb-qt-06", character: "quang-trung", question: "Đêm mồng 3 Tết ở Hà Hồi, quân ta làm cách nào mà giặc phải hàng?", expect: "ngoc-hoi-dong-da-1789/ha-hoi", note: "Hà Hồi" },
  { id: "sb-qt-07", character: "quang-trung", question: "Bệ hạ phá đồn Ngọc Hồi bằng cách nào?", expect: "ngoc-hoi-dong-da-1789/ngoc-hoi", note: "Ngọc Hồi" },
  { id: "sb-qt-08", character: "quang-trung", question: "Sầm Nghi Đống chết ở đâu, ra sao?", expect: "ngoc-hoi-dong-da-1789/dong-da", note: "Khương Thượng, Đống Đa" },
  {
    id: "sb-qt-09",
    character: "quang-trung",
    history: [{ role: "user", text: "Bệ hạ phá đồn Ngọc Hồi bằng cách nào?" }, { role: "model", text: QT_NGOC_HOI }],
    open: "ngoc-hoi-dong-da-1789/ngoc-hoi",
    question: "Lúc ấy Tôn Sĩ Nghị ở Thăng Long làm gì?",
    expect: "ngoc-hoi-dong-da-1789/thang-long",
    note: "Nối tiếp khi sa bàn 1789 đang mở: nhảy tới giai đoạn được hỏi",
  },
  { id: "sb-qt-10", character: "quang-trung", question: "Lê Sát phục binh ở Chi Lăng giết Liễu Thăng thế nào?", expect: "chi-lang-xuong-giang-1427/chi-lang", note: "Trận 1427 kể qua lời người đời sau" },
  { id: "sb-qt-11", character: "quang-trung", question: "Trận Rạch Gầm – Xoài Mút diễn ra thế nào?", expect: "none", note: "Trận của chính nhân vật nhưng không có sa bàn: ra ảnh kho" },
];
