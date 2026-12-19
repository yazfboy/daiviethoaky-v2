/**
 * Chuỗi chữ giới thiệu → bản đồ ở trang chủ chỉ chạy lần đầu vào trang chủ trong phiên (Phase 11).
 * html[data-bando] có mặt nghĩa là cột trái đã là bản đồ. Script dưới chạy trong <head> trước khi trang vẽ, để tải lại
 * trang trong cùng phiên (hoặc khi bật giảm chuyển động) thì hiện thẳng bản đồ, không thấy chữ nháy lên rồi tắt.
 */
export const BANDO_KEY = "dvhk-bando";

export const BANDO_SCRIPT = `(function(){try{if(sessionStorage.getItem('${BANDO_KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.bando='1'}catch(e){document.documentElement.dataset.bando='1'}})();`;

/** Thời gian giữ chữ giới thiệu sau khi intro xong (ms). */
export const GIU_CHU_MS = 3500;
/** Mỗi thời kỳ dừng (ms). */
export const DUNG_MS = 7000;
/** Khung cả nước giữ một nhịp khi bản đồ vừa hiện, rồi mới lia vào thời kỳ đầu (ms). */
export const MO_MAN_MS = 1300;
