// Cỡ chữ lời thoại (Phase 12, mục Cài đặt): nhớ theo trình duyệt, áp bằng html[data-co-chu] và lớp .loi-thoai.

export const TEXT_SIZES = [
  { id: "vua", label: "Vừa" },
  { id: "lon", label: "Lớn" },
  { id: "rat-lon", label: "Rất lớn" },
] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["id"];
export const TEXT_SIZE_KEY = "dvhk-co-chu";

/** Chạy trong <head> trước khi trang vẽ, để lời thoại hiện đúng cỡ ngay từ đầu. */
export const TEXT_SIZE_SCRIPT = `(function(){try{var v=localStorage.getItem('${TEXT_SIZE_KEY}');if(v==='lon'||v==='rat-lon')document.documentElement.dataset.coChu=v}catch(e){}})();`;
