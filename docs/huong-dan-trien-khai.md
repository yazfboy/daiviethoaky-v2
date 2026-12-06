# Hướng dẫn triển khai public (Phase 7)

Việc chủ dự án làm một lần trên Render và GitHub. Coder không tạo tài khoản hay khóa.
App chạy trên Render (web service gói miễn phí, vùng Oregon, Mỹ); trang github.io chỉ là cổng vào.
Không dùng vùng Singapore: Gemini từ chối gọi từ IP Render Singapore ("User location is not supported for the API use."), mọi luồng AI đều lỗi.

## Chuyển service đã tạo ở Singapore sang Oregon

Render không cho đổi vùng của service đã có, phải xóa rồi tạo lại.

1. Render Dashboard → service **dai-viet-hoa-ky** → **Settings** → cuối trang **Delete Web Service** → gõ tên để xác nhận.
2. Dashboard → **Blueprints** → Blueprint cũ → **Settings** → **Delete Blueprint**.
3. Làm lại toàn bộ mục A bên dưới. Bản mới không có bản đang chạy để lấy chỉ mục video, nên lần build này dựng chỉ mục từ đầu (khoảng 3.000 đơn vị quota YouTube, 10–20 phút).
4. Nếu URL mới khác `https://dai-viet-hoa-ky.onrender.com`, làm bước B.3 (biến `APP_URL`) rồi chạy lại workflow cổng vào.

## A. Tạo service trên Render (khoảng 15 phút, lần build đầu thêm 10–20 phút)

1. Vào https://dashboard.render.com, đăng nhập bằng GitHub (nếu chưa có tài khoản thì tạo, gói Hobby miễn phí).
2. Bấm **New** → **Blueprint**.
3. Chọn repo `yazfboy/daiviethoaky-v2` (lần đầu phải bấm "Configure account" để cho Render đọc repo này), nhánh `main`.
4. Render đọc file `render.yaml` và hiện service **dai-viet-hoa-ky** (Web Service, Free, Oregon). Đặt tên Blueprint tùy ý.
5. Render hỏi giá trị cho 4 biến (đánh dấu `sync: false`). Dán đúng giá trị như trong file `.env` ở máy:
   - `GEMINI_API_KEYS`
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN`
   - `YOUTUBE_API_KEYS`
   (`VIDEO_BRIEF_SECRET`, `PAINTING_BRIEF_SECRET` Render tự sinh, không cần nhập.)
6. Bấm **Apply**. Render bắt đầu build lần đầu:
   - Bước `video:prepare` dựng chỉ mục video từ đầu bằng YouTube Data API (khoảng 3.000 đơn vị quota, 10–15 phút).
   - Các lần deploy sau chỉ lấy chỉ mục từ bản đang chạy rồi cập nhật phần mới (vài chục đơn vị, dưới 1 phút).
7. Build xong, service ở trạng thái **Live**. URL dạng `https://dai-viet-hoa-ky.onrender.com` (nếu tên đã có người dùng, Render thêm đuôi, vd `dai-viet-hoa-ky-abcd.onrender.com`). **Gửi tôi URL này.**
8. Kiểm nhanh: mở `<URL>/api/health`, phải thấy `{"ok":true,"app":"dai-viet-hoa-ky",...,"videoIndex":<số lớn hơn 0>}`.

Từ đây, mỗi lần push lên `main` Render tự build và deploy (`autoDeployTrigger: commit`).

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
