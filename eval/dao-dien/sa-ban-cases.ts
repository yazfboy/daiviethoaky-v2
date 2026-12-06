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

  // ── Trần Hưng Đạo ──
  { id: "sb-thd-01", character: "tran-hung-dao", question: "Ngày trước Ngô Quyền cắm cọc ở sông Bạch Đằng ra sao mà ngài học theo?", expect: "bach-dang-938/cam-coc", note: "Trận đời trước, đúng trận 938" },
  { id: "sb-thd-02", character: "tran-hung-dao", question: "Năm 938, Ngô Quyền dụ thuyền Nam Hán vào bãi cọc lúc nước lên thế nào?", expect: "bach-dang-938/nhu-dich", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-thd-03", character: "tran-hung-dao", question: "Ngài kể trận Bạch Đằng năm 1288.", expect: "none", note: "Chưa có sa bàn 1288 (bước 3 sẽ đổi kỳ vọng); tuyệt đối không hiện sa bàn 938 thay" },
  { id: "sb-thd-04", character: "tran-hung-dao", question: "Bài Hịch tướng sĩ ngài viết để làm gì?", expect: "none", note: "Không kể trận" },

  // ── Nguyễn Trãi ──
  { id: "sb-nt-01", character: "nguyen-trai", question: "Thuyền Nam Hán mắc cọc ở Bạch Đằng năm 938 thế nào, tiên sinh kể ta nghe?", expect: "bach-dang-938/phan-cong", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-nt-02", character: "nguyen-trai", question: "Tiên sinh có biết Ngô Quyền cho cắm cọc ở cửa biển Bạch Đằng ra sao không?", expect: "bach-dang-938/cam-coc", note: "Kế cắm cọc 938" },
  { id: "sb-nt-03", character: "nguyen-trai", question: "Côn Sơn nơi tiên sinh ở ẩn có gì đẹp?", expect: "none", note: "Không kể trận" },
  { id: "sb-nt-04", character: "nguyen-trai", question: "Bình Ngô đại cáo tiên sinh viết vào lúc nào?", expect: "none", note: "Không kể trận" },

  // ── Quang Trung ──
  { id: "sb-qt-01", character: "quang-trung", question: "Bệ hạ có biết Ngô Quyền nhử thuyền Nam Hán vào bãi cọc lúc triều lên không?", expect: "bach-dang-938/nhu-dich", note: "Trận 938 kể qua lời người đời sau" },
  { id: "sb-qt-02", character: "quang-trung", question: "Thua ở Bạch Đằng năm 938, vua Nam Hán đã làm gì?", expect: "bach-dang-938/ket-cuc", note: "Kết cục trận 938" },
  { id: "sb-qt-03", character: "quang-trung", question: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.", expect: "none", note: "Chưa có sa bàn Ngọc Hồi – Đống Đa (bước 3 sẽ đổi kỳ vọng); tuyệt đối không hiện sa bàn 938 thay" },
  { id: "sb-qt-04", character: "quang-trung", question: "Theo bệ hạ, người làm tướng cần đức tính gì?", expect: "none", note: "Không kể trận" },
];
