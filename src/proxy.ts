import { NextResponse, type NextRequest } from "next/server";
import { loginHref, SESSION_COOKIE } from "@/lib/authProtocol";
import { authSecret, decodeSession } from "@/lib/server/sessionToken";

// Phase 12: trang trò chuyện và Lịch sử cần đăng nhập. Chưa có phiên hợp lệ (kiểm chữ ký, không gọi CSDL) thì chuyển
// sang /dang-nhap?tiep=<trang định tới>, kể cả link ?vao=/tro-chuyen/<id> từ cổng github.io.
// Đây chỉ là lớp giao diện: các API vẫn tự kiểm phiên (401).

export function proxy(req: NextRequest) {
  const claims = decodeSession(req.cookies.get(SESSION_COOKIE)?.value, authSecret());
  if (claims) return NextResponse.next();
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
