import type { CharacterId } from "@/lib/characters";
import type { SaBanRef } from "@/lib/saBan/types";

// Kiểu dữ liệu của kho minh họa (dùng chung trình duyệt và server, không có bí mật).
// Phase 3: ảnh tư liệu (kho cố định). Phase 4: đoạn video tìm và cắt lúc người dùng hỏi (không có kho cố định).
// Phase 5 sẽ thêm "painting" (tranh AI) vào MediaRef.

/**
 * Loại ảnh. Mỗi loại có một nhãn bắt buộc hiện trước chú thích, để người xem không nhầm
 * ảnh chụp ngày nay, tượng hay tranh đời sau với tư liệu đương thời.
 */
export type MediaNature =
  | "anh-ngay-nay" // ảnh chụp di tích, phong cảnh ngày nay
  | "hien-vat" // ảnh chụp ngày nay một hiện vật của thời ấy
  | "anh-xua" // ảnh chụp cũ, có năm chụp (takenYear)
  | "tranh-doi-sau" // tranh vẽ cảnh, do người đời sau vẽ
  | "chan-dung-doi-sau" // tranh chân dung do người đời sau vẽ
  | "tuong-doi-sau" // ảnh chụp ngày nay một pho tượng dựng đời sau
  | "mo-hinh" // mô hình, cảnh dựng lại ngày nay
  | "so-do" // sơ đồ, bản đồ vẽ ngày nay
  | "ban-in-doi-sau" // trang sách in / chép đời sau
  | "ban-phuc-che"; // bản phục chế của một hiện vật

/** Giấy phép được nhận (xem danh sách nguồn được phép trong STATUS.md). */
export type LicenseId = "PD" | "CC0" | "CC BY 3.0" | "CC BY 4.0" | "CC BY-SA 3.0" | "CC BY-SA 4.0";

export interface ImageMedia {
  /** Mã ổn định, lưu trong lịch sử trò chuyện. Không đổi mã khi đã phát hành. */
  id: string;
  kind: "image";
  /** Chủ đề duy nhất mà ảnh thuộc về (một ảnh không dùng cho hai sự kiện). */
  topic: string;
  nature: MediaNature;
  /** Năm chụp, bắt buộc với nature "anh-xua". */
  takenYear?: number;
  /** Chú thích tiếng Việt viết tay: ảnh là gì, ở đâu, gắn với sự kiện nào. */
  caption: string;
  /** Người tạo ảnh (không phải người tải lên). */
  author: string;
  license: LicenseId;
  /** Trang mô tả file trên Wikimedia Commons. */
  sourcePage: string;
  /** URL file gốc trên upload.wikimedia.org (không kèm tham số). */
  original: string;
  width: number;
  height: number;
}

export interface Topic {
  id: string;
  /** Năm diễn ra (hoặc mốc chính) của chủ đề: chỉ nhân vật sống từ năm này trở đi mới được dùng. */
  year: number;
  /** Nhân vật được phép minh họa chủ đề này. */
  characters: CharacterId[];
  /** Mô tả ngắn cho AI Đạo diễn (không hiện ra giao diện). */
  title: string;
  /** Khi nào chọn chủ đề này (gợi ý cho AI Đạo diễn). */
  when: string;
}

/**
 * Loại hình của một đoạn video. Mỗi loại có nhãn bắt buộc hiện trước chú thích; cảnh dựng lại, phim truyện
 * và hoạt hình phải ghi rõ không phải tư liệu gốc.
 */
export type VideoNature =
  | "tu-lieu" // hình quay di tích, hiện vật, lễ hội ngày nay
  | "phim-tai-lieu" // phỏng vấn, sơ đồ, lời bình xen cảnh
  | "dung-lai" // diễn viên, phim truyện, cảnh dựng, sân khấu
  | "hoat-hinh"; // phim hoạt hình, đồ họa chuyển động

/**
 * Một đoạn video đã được cắt và kiểm định lúc người dùng hỏi (Phase 4). Không có kho clip cố định nên
 * lịch sử lưu nguyên thông tin đoạn, không chỉ mã.
 */
export interface VideoClip {
  kind: "video";
  /** Mã video YouTube (11 ký tự). */
  videoId: string;
  /** Mốc bắt đầu và kết thúc, tính bằng giây từ đầu video. */
  start: number;
  end: number;
  nature: VideoNature;
  /** Chú thích tiếng Việt, viết từ chính đoạn đã xem (bước kiểm định). */
  caption: string;
  /** Tên kênh đăng video. */
  channel: string;
  /** Tiêu đề video gốc (dùng làm tiêu đề khung phát, đọc cho trình đọc màn hình). */
  title: string;
  /** Video cho phép nhúng. false: chỉ hiện thẻ mở đúng đoạn trên YouTube. */
  embeddable: boolean;
}

/**
 * Một tranh cổ phong do AI vẽ dự phòng (Phase 5) khi kho không có ảnh tư liệu phù hợp.
 * Lịch sử trình duyệt chỉ lưu mã và chú thích (~150 byte), ảnh phục vụ từ server qua /api/paintings/[id].
 */
export interface PaintingRef {
  kind: "painting";
  /** Mã ổn định của file tranh trên server (chuỗi hex). */
  id: string;
  /** Chú thích tiếng Việt đủ dấu mô tả cảnh. */
  caption: string;
}

/** Tham chiếu một minh họa trong lịch sử trò chuyện. Phase 8 thêm sa bàn (mã trận và mã giai đoạn). */
export type MediaRef = { kind: "image"; id: string } | VideoClip | PaintingRef | SaBanRef;
