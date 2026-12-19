// Lấy refresh token Gmail API cho tài khoản Gmail của nhóm (Phase 12). Chạy MỘT lần ở máy.
//
// Chuẩn bị (xem docs/huong-dan-trien-khai.md, mục Gửi mail):
//   - Project Google Cloud riêng cho mail, đã bật Gmail API, màn đồng ý ở trạng thái "In production".
//   - OAuth client loại Web, redirect URI: http://localhost:3001/api/mail/oauth-callback
//   - .env có MAIL_GOOGLE_CLIENT_ID, MAIL_GOOGLE_CLIENT_SECRET.
// Chạy: TẮT dev server ở cổng 3001 trước, rồi: npm run mail:lay-token
// Script mở một máy chủ tạm ở cổng 3001, in link đăng nhập. Đăng nhập bằng Gmail CỦA NHÓM, bấm
// "Advanced → Go to ... (unsafe)" (app chưa xác minh, chỉ nhóm thấy màn này), đồng ý quyền gửi mail.
// Script in ra MAIL_GOOGLE_REFRESH_TOKEN để chép vào .env và vào Environment của Render. Không ghi token ra file nào.

import { createServer } from "node:http";
import { generateCodeVerifier, generateState, Google } from "arctic";

const id = process.env.MAIL_GOOGLE_CLIENT_ID?.trim();
const secret = process.env.MAIL_GOOGLE_CLIENT_SECRET?.trim();
if (!id || !secret) {
  console.error("Thiếu MAIL_GOOGLE_CLIENT_ID hoặc MAIL_GOOGLE_CLIENT_SECRET trong .env.");
  process.exit(1);
}

const PORT = 3001;
const REDIRECT = `http://localhost:${PORT}/api/mail/oauth-callback`;
const google = new Google(id, secret, REDIRECT);
const state = generateState();
const verifier = generateCodeVerifier();
const url = google.createAuthorizationURL(state, verifier, ["https://www.googleapis.com/auth/gmail.send"]);
url.searchParams.set("access_type", "offline");
url.searchParams.set("prompt", "consent");

const server = createServer(async (req, res) => {
  const u = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  if (u.pathname !== "/api/mail/oauth-callback") {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  if (u.searchParams.get("error")) {
    res.end("Đã hủy. Đóng tab này và chạy lại script nếu cần.");
    console.error(`Google trả lỗi: ${u.searchParams.get("error")}`);
    server.close();
    process.exitCode = 1;
    return;
  }
  if (u.searchParams.get("state") !== state) {
    res.writeHead(400).end("Sai state.");
    return;
  }
  try {
    const tokens = await google.validateAuthorizationCode(u.searchParams.get("code") ?? "", verifier);
    if (!tokens.hasRefreshToken()) throw new Error("Google không trả refresh token (thử thu hồi quyền app ở myaccount.google.com rồi chạy lại).");
    res.end("Xong. Quay lại cửa sổ dòng lệnh để chép token, rồi đóng tab này.");
    console.log("\nChép dòng dưới vào .env (và Environment của Render):\n");
    console.log(`MAIL_GOOGLE_REFRESH_TOKEN=${tokens.refreshToken()}\n`);
  } catch (e) {
    res.end("Lỗi, xem cửa sổ dòng lệnh.");
    console.error(`Lỗi: ${e.message}`);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});

server.listen(PORT, () => {
  console.log("Mở link sau trong trình duyệt, đăng nhập bằng Gmail CỦA NHÓM:\n");
  console.log(url.toString());
});
