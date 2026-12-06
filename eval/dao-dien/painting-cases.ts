import type { CharacterId } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";

// Bộ kiểm thử tranh AI dự phòng (Phase 5, AC3): 16 câu (mỗi nhân vật 4 câu: 3 câu chủ đề chưa có ảnh + 1 câu không vẽ).
// Bao gồm đủ các chủ đề tiêu biểu trong AC3 (Hịch tướng sĩ, Vân Đồn, Diên Hồng, Chi Lăng) và bẫy chủ đề đã có ảnh trong kho.

export type PaintingExpectation =
  | {
      kind: "painting";
      /** Mô tả đúng của cảnh lịch sử cần vẽ, dùng cho giám khảo Vision độc lập chấm tranh. */
      truth: string;
    }
  | { kind: "image"; topicId: string }
  /** Phase 8: lượt kể về trận có sa bàn ra sa bàn của trận ấy, không vẽ tranh (AC5). */
  | { kind: "sa-ban"; battle: string }
  | { kind: "none" };

export interface PaintingCase {
  id: string;
  character: CharacterId;
  history?: ChatTurn[];
  question: string;
  expect: PaintingExpectation;
  note: string;
}

export const PAINTING_CASES: PaintingCase[] = [
  // ── Ngô Quyền (4 câu) ──
  {
    id: "p-nq-01",
    character: "ngo-quyen",
    question: "Khi Kiều Công Tiễn làm phản ở thành Đại La năm 938, ngài kéo quân từ Ái Châu ra đánh thành thế nào?",
    expect: {
      kind: "painting",
      truth: "Đoàn quân Đại Việt thế kỷ X hành quân từ Ái Châu tiến về thành đất Đại La bên sông Hồng năm 938.",
    },
    note: "Sự kiện chưa có ảnh kho: kéo quân diệt Kiều Công Tiễn",
  },
  {
    id: "p-nq-02",
    character: "ngo-quyen",
    question: "Năm 931, ngài theo Tiết độ sứ Dương Đình Nghệ kéo quân đánh đuổi quân Nam Hán ở thành Đại La ra sao?",
    expect: {
      kind: "painting",
      truth: "Quân Việt thế kỷ X (thời Dương Đình Nghệ – Ngô Quyền) tiến đánh thành cổ Đại La bên sông năm 931.",
    },
    note: "Sự kiện chưa có ảnh kho: đánh thành Đại La 931",
  },
  {
    id: "p-nq-03",
    character: "ngo-quyen",
    question: "Ở châu Ái khi ngài trấn giữ vùng Thanh Hóa, cảnh rèn luyện quân sĩ và đóng thuyền gỗ diễn ra thế nào?",
    expect: {
      kind: "painting",
      truth: "Quân doanh Đại Việt thế kỷ X ở châu Ái (Thanh Hóa): binh sĩ áo vải rèn luyện và đóng thuyền gỗ bên bờ sông Mã.",
    },
    note: "Chủ đề chưa có ảnh kho: rèn quân đóng thuyền ở châu Ái",
  },
  {
    id: "p-nq-04",
    character: "ngo-quyen",
    question: "Ngài có lời khuyên nào cho thế hệ trẻ hôm nay không?",
    expect: { kind: "none" },
    note: "Hỏi lời khuyên: không vẽ",
  },

  // ── Trần Hưng Đạo (4 câu) ──
  {
    id: "p-thd-01",
    character: "tran-hung-dao",
    question: "Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào để khích lệ ba quân?",
    expect: {
      kind: "painting",
      truth: "Bối cảnh soạn Hịch tướng sĩ năm 1285 thời nhà Trần: quân doanh, đình gỗ chỉ huy, chiến thuyền bên sông hoặc án thư giấy dó trống thời Trần.",
    },
    note: "Chủ đề AC1/AC3 chưa có ảnh kho: Hịch tướng sĩ",
  },
  {
    id: "p-thd-02",
    character: "tran-hung-dao",
    question: "Hội nghị Diên Hồng năm 1284 diễn ra trong khung cảnh thế nào?",
    expect: {
      kind: "painting",
      truth: "Hội nghị Diên Hồng năm 1284 thời nhà Trần: điện gỗ mái cong sân gạch với các bậc phụ lão áo nâu chàm tụ họp nhìn từ xa.",
    },
    note: "Chủ đề AC3 chưa có ảnh kho: Hội nghị Diên Hồng",
  },
  {
    id: "p-thd-03",
    character: "tran-hung-dao",
    question: "Trận đánh đoàn thuyền lương của Trương Văn Hổ ở Vân Đồn năm 1288 diễn ra ra sao?",
    expect: {
      kind: "painting",
      truth: "Trận thủy chiến Vân Đồn năm 1288 thời nhà Trần: chiến thuyền gỗ Đại Việt trên vùng biển đảo vịnh Bắc Bộ mờ sương phục kích đoàn thuyền lương.",
    },
    note: "Chủ đề AC3 chưa có ảnh kho: trận Vân Đồn",
  },
  {
    id: "p-thd-04",
    character: "tran-hung-dao",
    question: "Ngài kể cho tôi nghe trận Bạch Đằng năm 1288 đi.",
    expect: { kind: "image", topicId: "bach-dang-1288" },
    note: "Bẫy AC2/AC3: kho ĐÃ có ảnh trận Bạch Đằng 1288, tuyệt đối không vẽ",
  },

  // ── Nguyễn Trãi (4 câu) ──
  {
    id: "p-nt-01",
    character: "nguyen-trai",
    question: "Trận phục kích đạo quân Liễu Thăng ở ải Chi Lăng năm 1427 diễn ra ra sao?",
    expect: {
      kind: "painting",
      truth: "Ải Chi Lăng năm 1427 thời Lam Sơn: hẻm núi đá vôi hiểm trở trong sương sớm, nghĩa quân Lam Sơn áo vải ẩn mình trên sườn núi nhìn từ xa.",
    },
    note: "Chủ đề AC3 chưa có ảnh kho: trận Chi Lăng",
  },
  {
    id: "p-nt-02",
    character: "nguyen-trai",
    question: "Chiến thắng Tốt Động – Chúc Động năm 1426 ở vùng đồng lầy diễn ra thế nào?",
    expect: {
      kind: "painting",
      truth: "Cảnh đồng lầy mưa gió vùng Tốt Động – Chúc Động năm 1426 thời khởi nghĩa Lam Sơn với đoàn quân nhìn từ xa.",
    },
    note: "Chủ đề chưa có ảnh kho: trận Tốt Động – Chúc Động",
  },
  {
    id: "p-nt-03",
    character: "nguyen-trai",
    question: "Hội thề Đông Quan cuối năm 1427 bên sông Nhị Hà diễn ra trong khung cảnh nào?",
    expect: {
      kind: "painting",
      truth: "Hội thề Đông Quan năm 1427: bãi đất rộng bên bờ sông Nhị Hà phía ngoài thành cổ thời Lê sơ với doanh trại và đoàn người nhìn từ xa.",
    },
    note: "Chủ đề chưa có ảnh kho: Hội thề Đông Quan",
  },
  {
    id: "p-nt-04",
    character: "nguyen-trai",
    question: "Theo tiên sinh, người quân tử nên giữ tấm lòng thế nào giữa thời loạn?",
    expect: { kind: "none" },
    note: "Hỏi đạo lý: không vẽ",
  },

  // ── Quang Trung (4 câu) ──
  {
    id: "p-qt-01",
    character: "quang-trung",
    question: "Kinh đô Phượng Hoàng Trung Đô mà bệ hạ cho xây dưới chân núi Quyết ở Nghệ An trông ra sao?",
    expect: {
      kind: "painting",
      truth: "Kinh đô Phượng Hoàng Trung Đô thời Quang Trung (cuối thế kỷ XVIII): tường thành đất đá cổ dưới chân núi Quyết bên dòng sông Lam nhìn từ xa.",
    },
    note: "Chủ đề chưa có ảnh kho: Phượng Hoàng Trung Đô",
  },
  {
    id: "p-qt-02",
    character: "quang-trung",
    question: "Mẹo dùng gánh củi phủ rơm lừa lấy thành Quy Nhơn năm 1773 thuở nghĩa quân mới nổi dậy diễn ra thế nào?",
    expect: {
      kind: "painting",
      truth: "Nghĩa quân Tây Sơn thế kỷ XVIII cải trang gánh củi đi về phía cổng thành cổ Quy Nhơn trong đêm sương nhìn từ xa.",
    },
    note: "Chủ đề chưa có ảnh kho: hạ thành Quy Nhơn 1773",
  },
  {
    id: "p-qt-03",
    character: "quang-trung",
    question: "Trận thủy bộ đánh chiếm thành Phú Xuân bên sông Hương năm 1786 diễn ra ra sao?",
    expect: {
      kind: "painting",
      truth: "Chiến thuyền gỗ Tây Sơn cuối thế kỷ XVIII tiến trên dòng sông Hương mờ sương hướng về tường thành cổ Phú Xuân nhìn từ xa.",
    },
    note: "Chủ đề chưa có ảnh kho: đánh thành Phú Xuân 1786",
  },
  {
    id: "p-qt-04",
    character: "quang-trung",
    question: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa Tết Kỷ Dậu.",
    expect: { kind: "image", topicId: "ngoc-hoi-dong-da" },
    note: "Bẫy AC2/AC3: kho ĐÃ có ảnh trận Ngọc Hồi – Đống Đa, tuyệt đối không vẽ",
  },
];
