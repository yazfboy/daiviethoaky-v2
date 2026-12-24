import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_HINT_COOKIE, loginHref, SESSION_COOKIE } from "@/lib/authProtocol";
import { accountKey, authSecret, decodeSession } from "@/lib/server/sessionToken";

// Phase 12: trang trò chuyện và Lịch sử cần đăng nhập. Chưa có phiên hợp lệ (kiểm chữ ký, không gọi CSDL) thì chuyển
// sang /dang-nhap?tiep=<trang định tới>, kể cả link ?vao=/tro-chuyen/<id> từ cổng github.io.
// Đây chỉ là lớp giao diện: các API vẫn tự kiểm phiên (401).

export function proxy(req: NextRequest) {
  const claims = decodeSession(req.cookies.get(SESSION_COOKIE)?.value, authSecret());
  if (claims) {
    const res = NextResponse.next();
    // Cookie báo hiệu bị mất hoặc lệch tài khoản (vd người dùng xóa một phần cookie): đặt lại cho khớp phiên.
    const key = accountKey(claims.uid);
    if (req.cookies.get(LOGIN_HINT_COOKIE)?.value !== key) {
      const secure = !!process.env.RENDER || req.nextUrl.protocol === "https:";
      res.cookies.set(LOGIN_HINT_COOKIE, key, { path: "/", sameSite: "lax", secure, expires: new Date(claims.exp * 1000) });
    }
    return res;
  }
  const { pathname, search } = req.nextUrl;
  const url = req.nextUrl.clone();
  const target = new URL(loginHref(`${pathname}${search}`), url);
  url.pathname = target.pathname;
  url.search = target.search;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/tro-chuyen/:path*", "/lich-su"],
};
