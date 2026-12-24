# Phase 12, bước 1: đề xuất dịch vụ, đăng nhập và thanh trên cùng (chờ chủ dự án duyệt)

> **Đã đổi ngày 24/12/2026.** Chủ dự án quyết định lịch sử chỉ lưu trên máy người dùng. Phần đăng nhập Google, cơ sở dữ liệu Neon, Gmail API, mail xác nhận, xem lịch sử ở máy khác và xóa tài khoản trong file này không còn dùng. Xem `thay-doi-24-12.md`.

Soạn ngày 19/12/2026. Hạn mức và điều khoản dưới đây kiểm trên trang chính thức của từng dịch vụ hôm nay; các dịch vụ này đổi gói miễn phí khá thường xuyên, nên trước khi tạo tài khoản nên xem lại một lượt.

## 1. Tóm tắt lựa chọn

| Việc | Đề xuất | Lý do chính |
|---|---|---|
| Cơ sở dữ liệu | **Neon** (Postgres), gói Free, vùng **AWS US West 2 (Oregon)** | Không hết hạn, không tự xóa; tự ngủ sau 5 phút và tự dậy khi có truy vấn (vài trăm ms), đúng ràng buộc "chịu được lúc nó dậy"; cùng vùng với Render nên truy vấn nhanh; Postgres chuẩn, dễ chuyển đi nơi khác bằng `pg_dump` |
| Gửi mail | **Gmail API** (HTTPS) bằng một tài khoản Gmail riêng của nhóm | Render gói miễn phí chặn cổng SMTP 25/465/587 từ 26/09/2025, nên chỉ gửi được qua API HTTPS. Dự án chưa có tên miền: mail gửi từ chính Gmail của nhóm qua máy chủ Google mới qua được SPF/DKIM/DMARC của gmail.com và vào hộp thư chính. Các dịch vụ như Brevo, Mailjet gửi "thay mặt" một địa chỉ @gmail.com thì trượt DMARC, dễ vào Spam |
| Đăng nhập Google | Tự làm luồng OAuth bằng thư viện **`arctic`** (bản 3.7, nhỏ, chỉ lo bước OAuth + PKCE) và phiên đăng nhập tự quản trong Postgres | Cần chèn bước đồng ý 18+ vào **giữa** lúc Google trả về và lúc tạo tài khoản ("không đồng ý thì không tạo tài khoản"). Các bộ trọn gói (Auth.js, Better Auth) tạo user ngay ở bước Google trả về, phải lách mới làm được; Auth.js nay chỉ còn bảo trì |
| Trình kết nối CSDL | **`postgres`** (postgres.js, bản 4.3, không phụ thuộc gói nào khác) | Chạy với mọi Postgres, tự nối lại khi Neon ngủ dậy; dùng chuỗi kết nối "pooled" của Neon |

Thư viện thêm vào `dependencies`: chỉ `arctic` và `postgres`. Mail gọi thẳng Gmail API bằng `fetch`, không thêm gói. Phiên đăng nhập dùng `node:crypto` có sẵn.

### Các phương án đã cân nhắc và loại

- **Render Postgres Free:** tự hết hạn sau 30 ngày. Loại.
- **Supabase Free:** tự tạm dừng project sau khoảng 1 tuần ít truy cập, phải vào bảng điều khiển bật lại bằng tay. Trái ràng buộc "không tự hết hạn".
- **MongoDB Atlas M0** (512 MB, không ngủ): dùng được, nhưng dữ liệu tài khoản và cuộc trò chuyện có quan hệ rõ (người dùng → cuộc → lượt), Postgres hợp hơn; Neon lại dư dung lượng hơn.
- **Firebase (Auth + Firestore):** gọn một nhà, nhưng SDK phía trình duyệt nặng, dễ kéo tụt Lighthouse (AC8), và phải dùng luồng đăng nhập của Firebase nên khó chèn bước đồng ý trước khi tạo tài khoản.
- **Resend:** khi chưa có tên miền chỉ gửi được tới chính email chủ tài khoản. Loại.
- **SMTP Gmail + App Password (Nodemailer):** bị Render chặn cổng SMTP. Loại.

## 2. Hạn mức gói miễn phí, chuyện gì xảy ra khi vượt, chi phí nếu nâng gói

### Neon Free
- Mỗi project: 1 GB lưu trữ, 100 CU-giờ tính toán mỗi tháng, tối đa 2 CU; 5 GB truyền dữ liệu ra ngoài mỗi tháng. Không cần thẻ, không tính tiền vượt mức.
- Tự ngủ sau 5 phút không có truy vấn; dậy khi có truy vấn mới, thường vài trăm ms.
- Ước lượng dùng: một lượt hỏi đáp (chữ + tham chiếu minh họa) khoảng 2–4 KB, nên 1 GB đủ cho hàng trăm nghìn lượt. Máy tính toán chỉ chạy khi có người dùng (Render cũng ngủ sau 15 phút), 100 CU-giờ ứng với khoảng 400 giờ chạy ở mức 0,25 CU, dư cho demo và thi.
- **Khi vượt:** quá 1 GB thì lệnh ghi bị từ chối; hết CU-giờ thì máy tính toán bị tạm ngưng tới tháng sau. Cả hai trường hợp app rơi vào chế độ "chưa lưu được lên tài khoản" (AC8): chat vẫn chạy, lượt mới giữ ở trình duyệt; người đang đăng nhập vẫn chat được; người mới thì chưa đăng nhập được cho tới khi CSDL hoạt động lại.
- **Lưu ý:** `/api/health` (Render gọi để kiểm tra sống) sẽ **không** chạm tới CSDL, để Neon được ngủ, không đốt CU-giờ.
- **Nâng gói (Launch, trả theo dùng, không phí tối thiểu):** khoảng 0,106 USD mỗi CU-giờ và 0,35 USD mỗi GB-tháng. Ví dụ 200 giờ chạy ở 0,25 CU và 1 GB ≈ 5,7 USD/tháng. Đổi gói không phải chuyển dữ liệu.

### Gmail API (tài khoản Gmail thường của nhóm)
- Miễn phí. Gmail thường gửi được khoảng 500 người nhận mỗi ngày (tính cuốn chiếu 24 giờ). App sẽ tự đặt trần thấp hơn (mặc định 300 mail/ngày) để không chạm ngưỡng.
- **Khi vượt:** Google chặn gửi khoảng 24 giờ, có thể khóa tạm tài khoản. App coi mail là "cố gắng gửi": lỗi thì ghi log, đăng nhập và chat vẫn bình thường (AC3).
- **Rủi ro token:** mã làm mới (refresh token) bị thu hồi nếu đổi mật khẩu tài khoản Gmail của nhóm, nếu thu hồi quyền app, hoặc nếu 6 tháng không dùng. Khi đó chạy lại script lấy mã (tôi viết sẵn) và thay biến môi trường trên Render.
- **Nâng cấp sau này:** mua tên miền (khoảng 10–15 USD/năm) rồi dùng dịch vụ mail có gói miễn phí như Resend (3.000 mail/tháng), hoặc Google Workspace (khoảng 7 USD/người/tháng, 2.000 mail/ngày).

### Đăng nhập Google
- Miễn phí. Chỉ xin `openid email profile` (quyền cơ bản) nên không cần Google xác minh app; màn đồng ý chuyển sang "In production" là ai có tài khoản Google cũng đăng nhập được.
- **Rủi ro:** nếu tải logo lên màn đồng ý của Google thì Google bắt xác minh thương hiệu (vài ngày làm việc). Đề xuất **chưa tải logo**; màn Google sẽ hiện tên "Đại Việt Họa Ký" bằng chữ.

### Render
- Không đổi gói. Thêm biến môi trường mới (mục 5).

## 3. Nơi đặt dữ liệu và quyền riêng tư

| Dữ liệu | Lưu ở đâu | Để làm gì | Xóa thế nào |
|---|---|---|---|
| Email, tên, ảnh đại diện Google, mã định danh Google, thời điểm xác nhận 18+ | Neon, Oregon (Mỹ) | Đăng nhập, gửi mail xác nhận, hiện ảnh đại diện | Người dùng bấm "Xóa tài khoản": xóa ngay toàn bộ |
| Các cuộc trò chuyện (câu hỏi, lời đáp, tham chiếu minh họa) | Neon, Oregon (Mỹ) | Xem lại, chat tiếp ở máy khác | Xóa từng cuộc, hoặc xóa tài khoản |
| Góp ý, báo sai sử | Neon, Oregon (Mỹ) + mail nhóm | Nhóm sửa lỗi nội dung | Xóa theo tài khoản; mail đã gửi về nhóm thì nhóm tự xóa |
| Phiên đăng nhập | Cookie HttpOnly ở trình duyệt + bảng phiên trong Neon | Giữ đăng nhập | Đăng xuất, hoặc tự hết hạn sau 30 ngày |
| Lời hỏi gửi tới Gemini | Google (Mỹ), như hiện nay | Tạo lời đáp | Theo chính sách Gemini API gói miễn phí (đã báo ở bước 18+) |

Không lưu mật khẩu, không lưu mã truy cập Google của người dùng (chỉ đọc hồ sơ một lần lúc đăng nhập rồi bỏ).

**Về luật Việt Nam:** Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực 01/01/2026) và Nghị định 356/2025/NĐ-CP hướng dẫn thi hành có quy định về chuyển dữ liệu cá nhân ra nước ngoài, có trường hợp phải lập hồ sơ đánh giá tác động. Dữ liệu ở đây nằm ở Mỹ (Neon, Render và Gemini đều ở Mỹ). Tôi không phải người tư vấn pháp lý: trong app tôi sẽ viết thông báo đồng ý nói rõ lưu gì, ở đâu (Mỹ), để làm gì, bên nào xử lý (Neon, Render, Google), xóa thế nào, và người dùng phải đồng ý mới tạo tài khoản. Phần hồ sơ pháp lý (nếu cần) đề nghị nhóm hỏi giảng viên hoặc ban tổ chức.

## 4. Thiết kế kỹ thuật chính (để chủ dự án nắm, không cần duyệt từng dòng)

- **Phiên đăng nhập không làm chậm chữ đầu:** cookie `dvhk_phien` (HttpOnly, SameSite=Lax, Secure trên Render) mang mã phiên + mã người dùng + hạn, ký HMAC bằng `AUTH_SECRET`. `/api/chat`, `/api/director`, `/api/painting`, `/api/tts` chỉ kiểm chữ ký (vài micro giây, không gọi CSDL) → thiếu hoặc sai thì 401. Việc kiểm phiên còn sống (đã đăng xuất / xóa tài khoản chưa) đọc CSDL có bộ nhớ đệm 60 giây và hạn chờ ngắn; CSDL đang ngủ thì không chặn chat (AC8).
- **Lịch sử lưu sau lượt, không chen vào luồng chữ:** `/api/chat` giữ nguyên cách làm hiện nay (trình duyệt gửi lịch sử lên). Khi một lượt xong, trình duyệt gửi lượt đó lên API lịch sử ở một request riêng. Lỗi thì giữ trong hàng chờ ở `localStorage`, hiện dòng nhỏ "chưa lưu được lên tài khoản" và gửi bù khi kết nối lại. Mỗi lượt có mã riêng nên gửi bù hay đưa lịch sử cũ lên không bị nhân đôi.
- **Đăng nhập:** `/dang-nhap?tiep=<đường dẫn>` → Google → `/api/auth/google/callback`. Người cũ: tạo phiên, về đúng `tiep`. Người mới: chưa tạo gì, chỉ giữ hồ sơ Google trong cookie tạm đã ký (10 phút) → trang đồng ý `/dang-ky` (18+ + thông báo dữ liệu) → đồng ý thì tạo tài khoản, tạo phiên, gửi mail; từ chối thì xóa cookie tạm. Đường dẫn `tiep` chỉ nhận đường nội bộ (chống chuyển hướng ra ngoài). Link `?vao=/tro-chuyen/<id>` từ cổng github.io giữ nguyên: trang chat thấy chưa đăng nhập thì đưa sang `/dang-nhap?tiep=/tro-chuyen/<id>`.
- **Cookie 18+ cũ (`dvhk_18`) và tờ thiếp 18+ ở màn chat:** thay bằng bước đồng ý gắn với tài khoản. API không còn trả 403 CONSENT_REQUIRED mà trả 401 khi không có phiên.
- **Đăng nhập cho đo kiểm:** `POST /api/auth/thu` với biến `TEST_LOGIN_SECRET`, chỉ bật khi chạy ở máy; có biến `RENDER` (bản công khai) thì route này luôn trả 404 dù có khóa. `npm run do:chu-dau` sẽ gọi route này để lấy cookie.
- **Giới hạn tần suất:** đếm theo người dùng (thay cho mã phiên cũ) + IP; thêm luồng `login` (đăng nhập), `mail`, `feedback` (góp ý: 5 lần/10 phút mỗi người, 20 lần/giờ mỗi IP; gửi 20 lần liền sẽ bị chặn kèm thông báo).
- **Bảng dữ liệu:** `users`, `sessions`, `conversations` (mỗi nhân vật nhiều cuộc), `messages`, `feedback`. Mọi truy vấn cuộc trò chuyện đều lọc theo `user_id` của phiên: đổi mã cuộc của người khác thì nhận 404. Xóa tài khoản xóa dây chuyền mọi bảng con.
- **Đường dẫn mới:** `/lich-su`, `/gioi-thieu`, `/dang-nhap`, `/dang-ky`. Góp ý và Cài đặt là hộp thoại mở từ thanh trên cùng, không phải trang riêng.
- **Phần đụng tới Phase 11:** thanh trên cùng đặt trong `layout.tsx` (không phải `page.tsx`). Trang chủ có thể phải sửa 1 lớp CSS chiều cao (`min-h-dvh` → trừ chiều cao thanh) để màn 1920×1080 không bị cuộn và điện thoại vẫn thấy thẻ nhân vật đầu; sẽ ghi rõ trong báo cáo. Intro và rồng chuyển cảnh nằm trên thanh (z-index cao hơn).

## 5. Việc chủ dự án tự làm

Làm theo thứ tự; xong bước nào thì gửi tôi các giá trị **qua file `.env` ở máy** (không dán khóa vào chat).

### A. Tài khoản Gmail của nhóm
1. Tạo một tài khoản Gmail riêng cho app (vd `daiviethoaky.nhom@gmail.com`), không dùng Gmail cá nhân. Địa chỉ này vừa gửi mail xác nhận, vừa nhận góp ý (hoặc nhận góp ý ở địa chỉ khác, tùy nhóm).
2. Bật xác minh 2 bước cho tài khoản đó (bảo vệ tài khoản; không cần App Password).

### B. Google Cloud, project 1: đăng nhập (dùng tài khoản Gmail của nhóm hoặc của chủ dự án)
1. Vào https://console.cloud.google.com → tạo project "Dai Viet Hoa Ky".
2. **Google Auth Platform → Branding:** tên app "Đại Việt Họa Ký"; email hỗ trợ; **không tải logo**; trang chủ `https://dai-viet-hoa-ky.onrender.com`; chính sách quyền riêng tư `https://dai-viet-hoa-ky.onrender.com/gioi-thieu#du-lieu`; miền được phép: `dai-viet-hoa-ky.onrender.com` (nếu Console không nhận, báo tôi).
3. **Audience:** loại người dùng External → bấm **Publish app** → trạng thái **In production**.
4. **Data access:** chỉ để `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
5. **Clients → Create client → Web application**, tên "DVHK web":
   - Authorized JavaScript origins: `http://localhost:3001`, `https://dai-viet-hoa-ky.onrender.com`
   - Authorized redirect URIs: `http://localhost:3001/api/auth/google/callback`, `https://dai-viet-hoa-ky.onrender.com/api/auth/google/callback`
   - Lưu **Client ID** và **Client secret**.

### C. Google Cloud, project 2: gửi mail (đăng nhập bằng tài khoản Gmail của nhóm)
Tách project riêng để project đăng nhập không dính quyền gửi mail (quyền "nhạy cảm").
1. Tạo project "DVHK Gui Mail" → **APIs & Services → Library** → bật **Gmail API**.
2. Branding: tên "DVHK Gửi Mail", email hỗ trợ. Audience: External → **Publish app → In production** (để mã làm mới không tự hết hạn sau 7 ngày như ở chế độ Testing). Không cần gửi xác minh: chỉ tài khoản của nhóm dùng.
3. Clients → Create client → Web application, redirect URI: `http://localhost:3001/api/mail/oauth-callback` (chỉ dùng một lần ở máy). Lưu Client ID, Client secret.
4. Ở bước 2 của Phase tôi sẽ viết script `npm run mail:lay-token`: chạy ở máy, mở trang Google, chủ dự án đăng nhập bằng Gmail của nhóm, bấm "Advanced → Go to DVHK Gửi Mail (unsafe)" (vì app chưa xác minh, chỉ nhóm thấy màn này), đồng ý quyền gửi mail → script in ra refresh token để chép vào `.env`.

### D. Neon
1. Đăng ký https://neon.com (Free, không cần thẻ).
2. Tạo project "dai-viet-hoa-ky", Postgres bản mới nhất, vùng **AWS US West 2 (Oregon)**.
3. Connect → bật **Connection pooling** → chép chuỗi kết nối (`postgresql://...-pooler...`).
4. Bảng dữ liệu do tôi tạo bằng `npm run db:migrate` (chạy ở máy, dùng chuỗi trên).

### E. Biến môi trường

| Biến | Ở máy (`.env`) | Trên Render |
|---|---|---|
| `APP_URL` | `http://localhost:3001` | `https://dai-viet-hoa-ky.onrender.com` |
| `DATABASE_URL` | chuỗi pooled của Neon | như ở máy |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | từ B.5 | như ở máy |
| `AUTH_SECRET` | chuỗi ngẫu nhiên ≥ 32 byte (tôi có lệnh tạo) | `render.yaml` để Render tự sinh |
| `MAIL_GOOGLE_CLIENT_ID`, `MAIL_GOOGLE_CLIENT_SECRET`, `MAIL_GOOGLE_REFRESH_TOKEN` | từ C.3, C.4 | như ở máy |
| `MAIL_FROM` | Gmail của nhóm | như ở máy |
| `FEEDBACK_TO` | địa chỉ nhận góp ý | như ở máy |
| `TEST_LOGIN_SECRET` | chuỗi ngẫu nhiên (chỉ cho đo kiểm) | **không đặt** |
| Tùy chọn | `RATE_LIMIT_LOGIN`, `RATE_LIMIT_FEEDBACK`, `MAIL_DAILY_CAP` | tùy chọn |

Biến cũ `GEMINI_API_KEYS`, `CLOUDFLARE_*`, `TTS_*`... giữ nguyên.

### F. Để kiểm thử AC
- 2 tài khoản Gmail thử (không nằm trong danh sách test user nào) để kiểm mail xác nhận vào hộp thư chính (AC3) và đăng nhập ngoài danh sách thử nghiệm (AC2).

## 6. Bản phác thanh trên cùng

Chung: nền sơn mài tối như đầu màn chat hiện nay (`lacquer-bar`), chữ màu quỳ/kem, font Hina Mincho cho tên app, Literata cho mục. Icon là SVG tự vẽ nét bút (không emoji). Mục đang mở có gạch chân son. Viền focus dùng `--ring` đang có.

### Desktop 1920×1080: một hàng, cao 56 px, dính trên đầu trang

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [logo] Đại Việt Họa Ký      Trò chuyện ▾   Lịch sử   Giới thiệu   Góp ý   Cài đặt        [Đăng nhập] │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
                              │
                              └─ bảng thả xuống (Enter/Space mở, mũi tên chọn, Esc đóng):
                                 ┌────────────────────────────────────────────┐
                                 │ [chân dung] Ngô Quyền        938           │
                                 │ [chân dung] Trần Hưng Đạo    1288          │
                                 │ [chân dung] Nguyễn Trãi      1427          │
                                 │ [chân dung] Quang Trung      1789          │
                                 └────────────────────────────────────────────┘

Khi đã đăng nhập, góc phải là ảnh đại diện tròn 32 px; bấm vào mở:
                                                                     ┌──────────────────────────┐
                                                                     │ Nguyễn Văn A             │
                                                                     │ a@gmail.com              │
                                                                     │ ──────────────────────── │
                                                                     │ Đăng xuất                │
                                                                     │ Xóa tài khoản…           │
                                                                     └──────────────────────────┘
```

Ở màn chat desktop: thanh chung nằm trên, đầu màn chat (chân dung, tên, "Cuộc trò chuyện mới") giữ như hiện nay ngay bên dưới.

### Điện thoại 360×740: cao 48 px

```
┌──────────────────────────────────────────┐
│ [logo] Đại Việt Họa Ký      [ảnh]  [≡]   │   ← [ảnh] = ảnh đại diện, hoặc chữ "Đăng nhập"
└──────────────────────────────────────────┘

Bấm [≡] (hoặc Esc / bấm lại để đóng): tấm phủ trượt xuống từ thanh
┌──────────────────────────────────────────┐
│ [logo] Đại Việt Họa Ký      [ảnh]  [×]   │
├──────────────────────────────────────────┤
│ Trò chuyện với                           │
│ [chân dung][chân dung][chân dung][c.dung]│
│  Ngô Quyền  Trần H.Đ.  Ng. Trãi  Q.Trung │
│ ──────────────────────────────────────── │
│ Lịch sử                                  │
│ Giới thiệu                               │
│ Góp ý                                    │
│ Cài đặt                                  │
└──────────────────────────────────────────┘
```

### Màn chat trên điện thoại: cần chủ dự án chọn

Hiện màn chat có sẵn đầu trang (về, chân dung, tên, "Cuộc trò chuyện mới") cao khoảng 56 px, cộng dòng thông báo AI khoảng 30 px. Thêm thanh chung 48 px nữa thì máy 740 px còn rất ít chỗ cho minh họa và lời thoại, nhất là khi bàn phím ảo mở.

- **Phương án A (đề xuất):** trên điện thoại, ở màn chat, gộp làm một hàng ≤ 56 px:
  ```
  ┌──────────────────────────────────────────┐
  │ [‹] [chân dung] Trần Hưng Đạo  [Mới] [≡] │
  └──────────────────────────────────────────┘
  ```
  Menu [≡] chứa đủ các mục chung (như trên) và mục tài khoản. Phải sửa phần đầu (header) của `ChatScreen`: chỉ giao diện, không đụng luồng chat.
- **Phương án B:** giữ hai tầng như desktop; khi bàn phím ảo mở thì ẩn thanh chung. Ít sửa `ChatScreen` hơn nhưng lúc không gõ vẫn mất 48 px.

## 7. Câu hỏi cần chủ dự án trả lời trước bước 2

1. Duyệt bộ dịch vụ: Neon (Oregon) + Gmail API bằng Gmail của nhóm + `arctic` + `postgres`?
2. Địa chỉ Gmail gửi mail và địa chỉ nhận góp ý là gì (có thể là một)?
3. Màn chat trên điện thoại: phương án A hay B?
4. Góp ý chung khi **chưa đăng nhập**: cho gửi (giới hạn theo IP, không kèm email) hay bắt đăng nhập? Đề xuất: cho gửi, vì Giới thiệu và trang chủ mở cho người chưa đăng nhập. "Báo sai sử" thì chỉ có trong màn chat nên luôn đã đăng nhập.
5. Đồng ý bỏ cookie 18+ cũ (`dvhk_18`) và tờ thiếp 18+ ở màn chat, thay bằng bước đồng ý gắn với tài khoản?
