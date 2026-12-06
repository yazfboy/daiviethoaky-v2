import type { CharacterId } from "@/lib/characters";

// Chữ riêng của trang chủ (tứ bình). Tách khỏi characters.ts vì file đó còn được server dùng.

export type Tone = "then" | "son" | "gian" | "gi";
export type SealShape = "vuong" | "kep" | "tron" | "doc";
export type EmblemKind = "coc" | "hich" | "thong" | "dao";

export interface HomePanel {
  /** Năm của trận đánh hay áng văn gắn với người này. */
  year: string;
  event: string;
  /** Một câu giới thiệu. */
  line: string;
  tone: Tone;
  seal: SealShape;
  emblem: EmblemKind;
}

export const HOME_PANELS: Record<CharacterId, HomePanel> = {
  "ngo-quyen": {
    year: "938",
    event: "Sông Bạch Đằng",
    line: "Cắm cọc dưới lòng sông, đợi nước triều rút rồi phá thuyền Nam Hán.",
    tone: "then",
    seal: "vuong",
    emblem: "coc",
  },
  "tran-hung-dao": {
    year: "1288",
    event: "Lại là Bạch Đằng",
    line: "Thống lĩnh quân Đại Việt, hai lần đánh lui quân Nguyên Mông vào năm 1285 và 1288.",
    tone: "son",
    seal: "kep",
    emblem: "hich",
  },
  "nguyen-trai": {
    year: "1428",
    event: "Bình Ngô đại cáo",
    line: "Bày mưu cho nghĩa quân Lam Sơn, giặc Minh rút về thì viết bài cáo báo thắng trận.",
    tone: "gian",
    seal: "tron",
    emblem: "thong",
  },
  "quang-trung": {
    year: "1789",
    event: "Ngọc Hồi, Đống Đa",
    line: "Hành quân ra Bắc giữa Tết Kỷ Dậu, mấy ngày đã đánh tan quân Thanh.",
    tone: "gi",
    seal: "doc",
    emblem: "dao",
  },
};

export const HOME_TEXT = {
  title: "Đại Việt Họa Ký",
  lead: "Hỏi chuyện bốn người từng cầm quân giữ nước, từ trận Bạch Đằng năm 938 tới Đống Đa năm 1789.",
  sub: "Họ trả lời bằng giọng của mình. Bên cạnh lời kể có sa bàn trận đánh hoặc ảnh tư liệu hợp câu hỏi.",
  pick: "Chọn người để trò chuyện",
  go: "Trò chuyện",
};
