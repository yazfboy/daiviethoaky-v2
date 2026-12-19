import { THOI_KY } from "./thoiKy";

/**
 * Các khung đang hiện trên trang chủ. Bản mẫu mốc 2 của Phase 11: một thời kỳ hoàn chỉnh (Khúc – Ngô – Đinh – Tiền Lê,
 * có trận Bạch Đằng 938 của Ngô Quyền) và khung kết. Chủ dự án duyệt bản mẫu rồi mới mở các thời kỳ còn lại.
 */
const BAN_MAU = new Set(["ngo-dinh-le", "ngay-nay"]);

export const THOI_KY_HIEN = THOI_KY.filter((t) => BAN_MAU.has(t.id));
