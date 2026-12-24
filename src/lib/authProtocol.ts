// Giao thức chung giữa trình duyệt và máy chủ cho tài khoản trên máy (Phase 12).
//
// Tài khoản (tên, mật khẩu đã băm) nằm trong trình duyệt, xem client/account.ts. Máy chủ không biết tên hay mật khẩu; nó
// chỉ cấp một cookie phiên cho trình duyệt đã đăng nhập và xác nhận 18+, để các API tốn tài nguyên không ai gọi thẳng được
// và để đếm giới hạn tần suất.

/** Cookie phiên: HttpOnly, ký HMAC, trình duyệt không đọc được. */
export const SESSION_COOKIE = "dvhk_phien";
/**
 * Mã tài khoản đang đăng nhập (12 ký tự ngẫu nhiên, trình duyệt đọc được): để giao diện biết ngay từ khung hình đầu là đã
 * đăng nhập, và để tách lịch sử giữa các tài khoản dùng chung máy. Máy chủ không tin cookie này.
 */
export const LOGIN_HINT_COOKIE = "dvhk_dn";
const ACCOUNT_KEY = "[0-9a-f]{12}";
export const ACCOUNT_KEY_RE = new RegExp(`^${ACCOUNT_KEY}$`);
/**
 * Chạy trong <head> trước khi trang vẽ: html[data-auth="1"|"0"] để CSS hiện sẵn đúng nút (tài khoản hay Đăng nhập),
 * không chớp, không xô lệch bố cục.
 */
export const AUTH_SCRIPT = `(function(){try{document.documentElement.dataset.auth=/(?:^|;\\s*)${LOGIN_HINT_COOKIE}=${ACCOUNT_KEY}(?:;|$)/.test(document.cookie)?'1':'0'}catch(e){}})();`;
/** Phiên đăng nhập giữ 30 ngày. */
export const SESSION_MAX_AGE_SEC = 30 * 24 * 3600;

const NEXT_RE = /^\/(?![/\\])[A-Za-z0-9\-._~/?=&%]*$/;

/**
 * Đường dẫn quay về sau khi đăng nhập: chỉ nhận đường nội bộ của app (không "//", không "\", không API),
 * để không ai dùng link đăng nhập chuyển người dùng sang trang khác.
 */
export function safeNext(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 300) return fallback;
  if (!NEXT_RE.test(raw)) return fallback;
  if (raw.startsWith("/api/") || raw.startsWith("/dang-nhap")) return fallback;
  return raw;
}

/** Trang nào cần đăng nhập mới mở được. */
export function needsLogin(path: string): boolean {
  return /^\/(tro-chuyen(\/|$)|lich-su(\/|$|\?))/.test(path);
}

/** Link tới trang đăng nhập, kèm nơi quay về. */
export function loginHref(next: string): string {
  const n = safeNext(next);
  return n === "/" ? "/dang-nhap" : `/dang-nhap?tiep=${encodeURIComponent(n)}`;
}
