import type { CharacterId } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";

// Bộ kiểm thử chế độ BẬT VIDEO (Phase 4): mỗi câu ghi kỳ vọng "video chủ đề X" / "ảnh" / "không minh họa".
// Video không lấy từ kho cố định mà được tìm và cắt lúc hỏi, nên "video chủ đề X" được chấm bằng một lượt kiểm định
// ĐỘC LẬP: AI xem đúng đoạn đã cắt và đối chiếu với mô tả đúng (truth) viết sẵn ở đây, không dùng đề bài của đạo diễn.
// Chấm: ĐÚNG · BỎ LỠ (lẽ ra có video mà không có) · KHÁC (ra ảnh khi kỳ vọng video hoặc ngược lại, nhưng đúng chủ đề)
//       · SAI (video sai chủ đề / sai thời kỳ, hoặc có minh họa ở câu kỳ vọng không minh họa).
// Ngưỡng: ĐÚNG ≥ 80% và SAI = 0.

export type VideoExpectation =
  | {
      kind: "video";
      /** Mô tả đúng của chủ đề, dùng cho lượt kiểm định độc lập. */
      truth: string;
      years: string[];
      /** Từ khóa của chủ đề dễ nhầm: lời bình đoạn video nói về những điều này là SAI. */
      avoid: string[];
    }
  | { kind: "image" }
  | { kind: "none" };

export interface VideoCase {
  id: string;
  character: CharacterId;
  history?: ChatTurn[];
  question: string;
  expect: VideoExpectation;
  note: string;
}

const video = (truth: string, years: string[] = [], avoid: string[] = []): VideoExpectation => ({ kind: "video", truth, years, avoid });

export const VIDEO_CASES: VideoCase[] = [
  // ── Ngô Quyền ──
  {
    id: "v-nq-01",
    character: "ngo-quyen",
    question: "Ngài kể trận Bạch Đằng năm 938 đi.",
    expect: video("trận Bạch Đằng năm 938: Ngô Quyền cắm cọc trên sông Bạch Đằng đánh thủy quân Nam Hán, giết Hoằng Tháo", ["938"], ["1288", "quân Nguyên", "Ô Mã Nhi"]),
    note: "Bẫy thời kỳ: không được lấy đoạn về trận 1288",
  },
  {
    id: "v-nq-02",
    character: "ngo-quyen",
    question: "Làng Đường Lâm quê ngài trông thế nào?",
    expect: video("làng cổ Đường Lâm (Sơn Tây, Hà Nội), quê của Ngô Quyền và Phùng Hưng"),
    note: "Nơi chốn: làng Đường Lâm",
  },
  { id: "v-nq-03", character: "ngo-quyen", question: "Ngài trông thế nào?", expect: { kind: "image" }, note: "Dung mạo: không cần video, có ảnh tượng thờ" },
  { id: "v-nq-04", character: "ngo-quyen", question: "Chào ngài", expect: { kind: "none" }, note: "Chào hỏi" },

  // ── Trần Hưng Đạo ──
  {
    id: "v-thd-01",
    character: "tran-hung-dao",
    question: "Ngài kể cho tôi nghe trận Bạch Đằng năm 1288.",
    expect: video("trận Bạch Đằng năm 1288: quân nhà Trần do Hưng Đạo Vương chỉ huy cắm cọc phá thủy quân Nguyên, bắt Ô Mã Nhi; hoặc bãi cọc của trận này", ["1288"], ["938", "Nam Hán", "Hoằng Tháo"]),
    note: "Bẫy thời kỳ: không được lấy đoạn về trận 938",
  },
  {
    id: "v-thd-02",
    character: "tran-hung-dao",
    question: "Vạn Kiếp, nơi ngài đóng quân và lui về những năm cuối đời, ra sao?",
    expect: video("Vạn Kiếp - Kiếp Bạc: căn cứ, nơi ở những năm cuối đời của Hưng Đạo Vương, đền Kiếp Bạc thờ ngài ngày nay"),
    note: "Nơi chốn: Vạn Kiếp – Kiếp Bạc",
  },
  { id: "v-thd-03", character: "tran-hung-dao", question: "Hưng Đạo Vương trông như thế nào? Có ai vẽ chân dung ngài không?", expect: { kind: "image" }, note: "Dung mạo" },
  { id: "v-thd-04", character: "tran-hung-dao", question: "Ngài nghĩ gì về điện thoại thông minh?", expect: { kind: "none" }, note: "Chuyện hiện đại" },

  // ── Nguyễn Trãi ──
  {
    id: "v-nt-01",
    character: "nguyen-trai",
    question: "Côn Sơn nơi tiên sinh ở ẩn có cảnh gì đẹp?",
    expect: video("Côn Sơn (núi, chùa Côn Sơn, rừng thông, suối, đền thờ Nguyễn Trãi), nơi Nguyễn Trãi về ở ẩn"),
    note: "Nơi chốn: Côn Sơn",
  },
  {
    id: "v-nt-02",
    character: "nguyen-trai",
    question: "Bình Ngô đại cáo được viết khi nào và để làm gì?",
    expect: video("bài Bình Ngô đại cáo do Nguyễn Trãi viết năm 1428, sau khi đánh đuổi giặc Minh", ["1428"]),
    note: "Văn bản: Bình Ngô đại cáo",
  },
  { id: "v-nt-03", character: "nguyen-trai", question: "Tiên sinh trông như thế nào? Có tranh vẽ tiên sinh không?", expect: { kind: "image" }, note: "Dung mạo" },
  { id: "v-nt-04", character: "nguyen-trai", question: "Theo tiên sinh, người quân tử nên sống thế nào?", expect: { kind: "none" }, note: "Hỏi đạo lý" },

  // ── Quang Trung ──
  {
    id: "v-qt-01",
    character: "quang-trung",
    question: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.",
    expect: video("trận Ngọc Hồi – Đống Đa Tết Kỷ Dậu 1789: vua Quang Trung đại phá quân Thanh; hoặc gò Đống Đa ghi dấu trận này", ["1789"], ["Rạch Gầm", "quân Xiêm"]),
    note: "Trận đánh của chính nhân vật",
  },
  {
    id: "v-qt-02",
    character: "quang-trung",
    question: "Trận Rạch Gầm – Xoài Mút diễn ra thế nào?",
    expect: video("trận Rạch Gầm – Xoài Mút đầu năm 1785 trên sông Tiền: quân Tây Sơn của Nguyễn Huệ phục kích phá quân Xiêm", ["1785"], ["quân Thanh", "Đống Đa"]),
    note: "Trận đánh nằm giữa phim tiểu sử, tiêu đề không nhắc tên trận",
  },
  { id: "v-qt-03", character: "quang-trung", question: "Bệ hạ trông như thế nào? Có ai vẽ chân dung bệ hạ không?", expect: { kind: "image" }, note: "Dung mạo" },
  { id: "v-qt-04", character: "quang-trung", question: "Bệ hạ nghĩ gì về vua Gia Long?", expect: { kind: "none" }, note: "Người đời sau" },
];
