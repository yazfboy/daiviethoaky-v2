// Giao thức chung giữa trình duyệt và máy chủ cho tài khoản Google (Phase 12).

/** Cookie phiên đăng nhập: HttpOnly, ký HMAC, trình duyệt không đọc được. */
export const SESSION_COOKIE = "dvhk_phien";
/**
 * Cookie báo "máy này đang đăng nhập" (không chứa gì bí mật, trình duyệt đọc được): để giao diện biết hiện ảnh đại
 * diện hay nút Đăng nhập ngay từ khung hình đầu, và khách chưa đăng nhập không phải gọi /api/auth/me. Giá trị là mã
 * ngắn 12 ký tự của tài khoản, để lịch sử nhớ tạm trong trình duyệt không lẫn giữa hai tài khoản dùng chung máy.
 * Máy chủ không tin cookie này: mọi kiểm tra quyền đều dựa vào SESSION_COOKIE.
 */
export const LOGIN_HINT_COOKIE = "dvhk_dn";
/**
 * Chạy trong <head> trước khi trang vẽ: html[data-auth="1"|"0"] để CSS hiện sẵn đúng nút (ảnh đại diện hay Đăng nhập),
 * không chớp, không xô lệch bố cục.
 */
export const AUTH_SCRIPT = `(function(){try{document.documentElement.dataset.auth=/(?:^|;\\s*)${LOGIN_HINT_COOKIE}=[0-9a-f]{12}(?:;|$)/.test(document.cookie)?'1':'0'}catch(e){}})();`;
/** Phiên đăng nhập giữ 30 ngày. */
export const SESSION_MAX_AGE_SEC = 30 * 24 * 3600;
/** Phiên bản lời đồng ý (18+ và thông báo dữ liệu). Đổi nội dung đáng kể thì tăng số này. */
export const CONSENT_VERSION = 1;

/** Thông tin tài khoản trả về trình duyệt. */
export interface PublicUser {
  name: string;
  email: string;
  picture: string | null;
}

/** Hồ sơ Google đang chờ người dùng đồng ý (lần đầu đăng nhập, chưa tạo tài khoản). */
export interface PendingProfile {
  name: string;
  email: string;
  picture: string | null;
}

const NEXT_RE = /^\/(?![/\\])[A-Za-z0-9\-._~/?=&%]*$/;

/**
 * Đường dẫn quay về sau khi đăng nhập: chỉ nhận đường nội bộ của app (không "//", không "\", không API),
 * để không ai dùng link đăng nhập chuyển người dùng sang trang khác.
 */
export function safeNext(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 300) return fallback;
  if (!NEXT_RE.test(raw)) return fallback;
  if (raw.startsWith("/api/") || raw.startsWith("/dang-nhap") || raw.startsWith("/dang-ky")) return fallback;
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
