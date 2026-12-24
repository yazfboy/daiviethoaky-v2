// Tiện ích cho các hộp thoại (Phase 7). Phase 12: xác nhận 18+ chuyển sang bước đồng ý gắn với tài khoản
// (trang /dang-nhap); cookie dvhk_18 và hàm đọc/ghi cookie đó đã bỏ.

/**
 * Đặt `inert` cho mọi phần tử nằm ngoài `node` (đi từ node lên tới body, khóa các nhánh anh em ở từng tầng),
 * để bàn phím và trình đọc màn hình chỉ đi trong hộp thoại. Trả hàm hoàn tác.
 */
export function inertOthers(node: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  let cur: HTMLElement | null = node;
  while (cur && cur !== document.body && cur.parentElement) {
    for (const sib of Array.from(cur.parentElement.children)) {
      if (sib !== cur && sib instanceof HTMLElement && !sib.inert && sib.tagName !== "SCRIPT") {
        sib.inert = true;
        changed.push(sib);
      }
    }
    cur = cur.parentElement;
  }
  return () => {
    for (const el of changed) el.inert = false;
  };
}
