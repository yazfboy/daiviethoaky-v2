# Hướng dẫn triển khai public

Việc chủ dự án làm một lần trên Render và GitHub. Coder không tạo tài khoản hay khóa.
App chạy trên Render (web service gói miễn phí, vùng Oregon, Mỹ); trang github.io chỉ là cổng vào.
Không dùng vùng Singapore: Gemini từ chối gọi từ IP Render Singapore ("User location is not supported for the API use."), mọi luồng AI đều lỗi.

## Chuyển service đã tạo ở Singapore sang Oregon

Render không cho đổi vùng của service đã có, phải xóa rồi tạo lại.

1. Render Dashboard → service **dai-viet-hoa-ky** → **Settings** → cuối trang **Delete Web Service** → gõ tên để xác nhận.
2. Dashboard → **Blueprints** → Blueprint cũ → **Settings** → **Delete Blueprint**.
3. Làm lại toàn bộ mục A bên dưới.
4. Nếu URL mới khác `https://dai-viet-hoa-ky.onrender.com`, làm bước B.3 (biến `APP_URL`) rồi chạy lại workflow cổng vào.

## A. Tạo service trên Render (khoảng 15 phút, cộng vài phút cho lần build đầu)

1. Vào https://dashboard.render.com, đăng nhập bằng GitHub (nếu chưa có tài khoản thì tạo, gói Hobby miễn phí).
2. Bấm **New** → **Blueprint**.
3. Chọn repo `yazfboy/daiviethoaky-v2` (lần đầu phải bấm "Configure account" để cho Render đọc repo này), nhánh `main`.
4. Render đọc file `render.yaml` và hiện service **dai-viet-hoa-ky** (Web Service, Free, Oregon). Đặt tên Blueprint tùy ý.
5. Render hỏi giá trị cho các biến đánh dấu `sync: false`. Dán đúng giá trị như trong file `.env` ở máy (biến tài khoản, cơ sở dữ liệu, mail: mục D):
   - `GEMINI_API_KEYS`
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN`
   (`PAINTING_BRIEF_SECRET` và `AUTH_SECRET` Render tự sinh, không cần nhập.)
6. Bấm **Apply**. Render cài gói và build Next.js (vài phút).
7. Build xong, service ở trạng thái **Live**. URL dạng `https://dai-viet-hoa-ky.onrender.com` (nếu tên đã có người dùng, Render thêm đuôi, vd `dai-viet-hoa-ky-abcd.onrender.com`). **Gửi tôi URL này.**
8. Kiểm nhanh: mở `<URL>/api/health`, phải thấy `{"ok":true,"app":"dai-viet-hoa-ky","uptimeSec":...}`.

Từ đây, mỗi lần push lên `main` Render tự build và deploy (`autoDeployTrigger: commit`). Ngày 07/12/2026 push xong Render không tự deploy: mở service, bấm **Manual Deploy** → **Deploy latest commit**.

Service tạo trước Phase 8 còn hai biến của phần video đã gỡ: `YOUTUBE_API_KEYS` và `VIDEO_BRIEF_SECRET`. App không đọc hai biến này nữa; xóa ở **Environment** của service cho gọn (không bắt buộc).

Lưu ý gói miễn phí: máy chủ ngủ sau 15 phút không có ai vào, thức dậy mất chừng một phút; 750 giờ chạy mỗi tháng; số phút build có hạn (xem Billing trên Dashboard).

## B. Bật trang cổng vào trên GitHub Pages (khoảng 5 phút)

Repo đang public nên dùng được GitHub Pages miễn phí.

1. Vào https://github.com/yazfboy/daiviethoaky-v2 → **Settings** → **Pages**.
2. Ở **Build and deployment** → **Source**, chọn **GitHub Actions**.
3. Nếu URL Render khác `https://dai-viet-hoa-ky.onrender.com`: vào **Settings** → **Secrets and variables** → **Actions** → tab **Variables** → **New repository variable**, tên `APP_URL`, giá trị là URL Render (không có `/` ở cuối).
4. Vào tab **Actions** → workflow **Trang cổng vào (GitHub Pages)** → **Run workflow** (nhánh `main`).
5. Chạy xong, trang cổng ở `https://yazfboy.github.io/daiviethoaky-v2/`.
   Link vào thẳng một nhân vật: `https://yazfboy.github.io/daiviethoaky-v2/?vao=/tro-chuyen/nguyen-trai`.

## C. Trước buổi demo

Xem mục "Đánh thức máy chủ" trong `docs/kich-ban-demo.md`.

## D. Tài khoản Google, cơ sở dữ liệu và mail (Phase 12)

Thiếu biến nào thì phần đó không chạy, phần còn lại vẫn chạy: chưa có `GOOGLE_*` thì trang đăng nhập báo chưa cấu hình; chưa có `MAIL_*` thì không gửi mail, lỗi ghi vào log. Riêng trên Render, thiếu `DATABASE_URL` hoặc `AUTH_SECRET` thì không ai đăng nhập được, tức là không chat được.

### D.1. Đăng nhập Google (project Google Cloud thứ nhất)

1. https://console.cloud.google.com → tạo project "Dai Viet Hoa Ky" → **Google Auth Platform**.
2. **Branding:** tên app "Đại Việt Họa Ký", email hỗ trợ, trang chủ `https://dai-viet-hoa-ky.onrender.com`, chính sách quyền riêng tư `https://dai-viet-hoa-ky.onrender.com/gioi-thieu#du-lieu`. Chưa tải logo (có logo thì Google bắt xác minh thương hiệu).
3. **Audience:** External → **Publish app**, trạng thái phải là **In production**. Để ở Testing thì chỉ người trong danh sách thử nghiệm mới đăng nhập được.
4. **Data access:** chỉ `openid`, `userinfo.email`, `userinfo.profile`.
5. **Clients → Create client → Web application**:
   - JavaScript origins: `http://localhost:3001`, `https://dai-viet-hoa-ky.onrender.com`
   - Redirect URIs: `http://localhost:3001/api/auth/google/callback`, `https://dai-viet-hoa-ky.onrender.com/api/auth/google/callback`
   - Chép vào `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
6. `APP_URL` phải trùng từng chữ với phần đầu của redirect URI, không có `/` ở cuối. Chạy ở máy với cổng 3000 thì thêm một redirect URI cho cổng 3000 và sửa `APP_URL` theo.

### D.2. Cơ sở dữ liệu Neon

1. https://neon.com → tạo project "dai-viet-hoa-ky", vùng **AWS US West 2 (Oregon)**.
2. **Connect** → bật **Connection pooling** → chép chuỗi kết nối vào `DATABASE_URL`.
3. Ở máy, chạy `npm run db:migrate` để tạo bảng. Lệnh in ra 6 bảng: conversations, deleted_conversations, feedback, messages, sessions, users. Chạy lại nhiều lần không sao; mỗi khi `db/schema.sql` đổi thì chạy lại trước khi deploy.
4. Nên tạo hai nhánh (branch) hoặc hai project: một cho chạy thử ở máy, một cho bản public, để dữ liệu thử không lẫn vào dữ liệu thật.

Xem góp ý: Neon → **SQL Editor** → `select * from feedback order by created_at desc`. Dòng có `mailed_at` trống là góp ý đã lưu nhưng chưa gửi được mail.

### D.3. Mail (project Google Cloud thứ hai, đăng nhập bằng Gmail của nhóm)

1. Tạo project "DVHK Gui Mail" → bật **Gmail API** → Branding (tên, email hỗ trợ) → Audience External → **Publish app**. Để ở Testing thì mã làm mới chết sau 7 ngày.
2. Clients → Web application, redirect URI `http://localhost:3001/api/mail/oauth-callback` → chép vào `MAIL_GOOGLE_CLIENT_ID`, `MAIL_GOOGLE_CLIENT_SECRET`.
3. Tắt dev server ở cổng 3001, chạy `npm run mail:lay-token`, mở link in ra, đăng nhập bằng Gmail của nhóm, bấm **Advanced → Go to ... (unsafe)**, đồng ý. Chép dòng `MAIL_GOOGLE_REFRESH_TOKEN=...` vào `.env`.
4. `MAIL_FROM` là Gmail của nhóm, `FEEDBACK_TO` là nơi nhận góp ý.

Đổi mật khẩu Gmail của nhóm, thu hồi quyền app hay 6 tháng không gửi mail nào thì mã làm mới chết (log có dòng `[mail] Lỗi gửi mail`): làm lại bước 3 rồi thay biến trên Render.

### D.4. Biến trên Render

Service → **Environment**, thêm: `APP_URL` (`https://dai-viet-hoa-ky.onrender.com`), `AUTH_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự; tạo service mới bằng Blueprint thì Render tự sinh), `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MAIL_GOOGLE_CLIENT_ID`, `MAIL_GOOGLE_CLIENT_SECRET`, `MAIL_GOOGLE_REFRESH_TOKEN`, `MAIL_FROM`, `FEEDBACK_TO`. Tùy chọn: `MAIL_DAILY_CAP`, `RATE_LIMIT_LOGIN`, `RATE_LIMIT_ACCOUNT`, `RATE_LIMIT_HISTORY`, `RATE_LIMIT_FEEDBACK`.

- **Không** đặt `TEST_LOGIN_SECRET` trên Render. Có lỡ đặt thì đường đăng nhập thử vẫn tắt.
- Đổi `AUTH_SECRET` thì mọi người phải đăng nhập lại, dữ liệu không mất.

### D.5. Kiểm sau khi deploy

1. Đăng nhập bằng một Gmail không nằm trong danh sách thử nghiệm nào: phải qua được, có bước đồng ý, mail xác nhận vào hộp thư chính trong 2 phút.
2. Chat một lượt, đăng nhập ở cửa sổ ẩn danh: trang Lịch sử có cuộc đó.
3. Gửi một góp ý: mail nhóm nhận được.
4. DevTools → Application → Cookies: `dvhk_phien` có HttpOnly, Secure, SameSite=Lax.
