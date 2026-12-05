/**
 * Gọi fn sau khi trang tải xong và trình duyệt rảnh (tối đa chờ thêm 1,5 s). Trả về hàm hủy.
 * Dùng để nạp phần trang trí (trống đồng, gói hiệu ứng) mà không tranh băng thông với nội dung chính.
 */
export function afterLoad(fn: () => void): () => void {
  let cancelled = false;
  let idle = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (cancelled) return;
    if ("requestIdleCallback" in window) idle = window.requestIdleCallback(() => !cancelled && fn(), { timeout: 1500 });
    else timer = setTimeout(() => !cancelled && fn(), 200);
  };
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener("load", run);
    if (idle) window.cancelIdleCallback(idle);
    if (timer) clearTimeout(timer);
  };
}

/** Promise tương ứng afterLoad (không hủy được). */
export function whenLoaded(): Promise<void> {
  return new Promise((resolve) => {
    afterLoad(resolve);
  });
}
