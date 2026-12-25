<p align="center">
  <img src="public/nhan-dien/logo-nho.webp" alt="Logo Đại Việt Họa Ký" width="120" />
</p>

<h1 align="center">Đại Việt Họa Ký</h1>

<p align="center">
  Ứng dụng web trò chuyện nhập vai bằng tiếng Việt với bốn danh nhân lịch sử Việt Nam, kết hợp bản đồ 4.000 năm, AI Đạo diễn chọn sa bàn trận đánh động, ảnh tư liệu có nguồn, tranh AI kiểm duyệt và giọng đọc AI.
</p>

<p align="center">
  <a href="https://yazfboy.github.io/daiviethoaky-v2/"><strong>Trải nghiệm trực tuyến (qua trang cổng)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://dai-viet-hoa-ky.onrender.com">Máy chủ trực tiếp (Render)</a>
  &nbsp;·&nbsp;
  <a href="https://yazfboy.github.io/daiviethoaky-v2/?vao=/tro-chuyen/nguyen-trai">Vào thẳng Nguyễn Trãi</a>
</p>

## Mục lục

- [Trải nghiệm nhanh trên web](#trải-nghiệm-nhanh-trên-web)
- [Tính năng chính](#tính-năng-chính)
- [Cài đặt và chạy trên máy](#cài-đặt-và-chạy-trên-máy)
- [Kiểm thử và đánh giá](#kiểm-thử-và-đánh-giá)
- [Triển khai](#triển-khai)
- [Cấu trúc dự án và tài liệu](#cấu-trúc-dự-án-và-tài-liệu)
- [Công nghệ, nguồn dữ liệu và minh bạch](#công-nghệ-nguồn-dữ-liệu-và-minh-bạch)
- [Tác giả và giấy phép](#tác-giả-và-giấy-phép)

---

## Trải nghiệm nhanh trên web

1. **Mở trang cổng:** Truy cập [yazfboy.github.io/daiviethoaky-v2](https://yazfboy.github.io/daiviethoaky-v2/) (hoặc gắn `?vao=/tro-chuyen/<id>` để vào thẳng một nhân vật, ví dụ `?vao=/tro-chuyen/nguyen-trai`).
   - *Lưu ý:* Máy chủ Render gói miễn phí tự ngủ sau **15 phút** không có người truy cập. Trang cổng sẽ tự gọi `/api/health` để đánh thức máy chủ (thường mất khoảng 1 phút) rồi tự chuyển vào ứng dụng.
2. **Khám phá trang chủ và chọn nhân vật:** Xem bản đồ 4.000 năm phủ nền trang chủ rồi chọn một trong bốn danh nhân để bắt đầu.
3. **Tạo tài khoản cục bộ (18+):** Ở lần đầu vào trò chuyện, đặt tên và mật khẩu ngay trên trình duyệt, đọc thông báo dữ liệu và xác nhận **từ 18 tuổi trở lên**. Tài khoản và lịch sử chỉ lưu trên trình duyệt của bạn, không gửi lên cơ sở dữ liệu ngoài.
4. **Hỏi thử các tình huống nổi bật:**
   - **Xem sa bàn trận đánh động:** Hỏi Ngô Quyền *"Ngài nhử quân Nam Hán vào bãi cọc thế nào?"* hoặc hỏi Quang Trung *"Bệ hạ phá đồn Ngọc Hồi bằng cách nào?"*
   - **Xem ảnh tư liệu Wikimedia Commons:** Hỏi Nguyễn Trãi *"Côn Sơn nơi tiên sinh ở ẩn có cảnh gì đẹp?"* hoặc hỏi Quang Trung *"Bệ hạ trông như thế nào? Có ai vẽ chân dung bệ hạ không?"*
   - **Xem tranh AI dự phòng có kiểm duyệt:** Hỏi Trần Hưng Đạo *"Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào để khích lệ ba quân?"*
   - **Kiểm tra ranh giới thời đại:** Hỏi Quang Trung *"Bệ hạ nghĩ gì về vua Gia Long?"* (nhân vật trả lời theo mốc năm 1791 và không gán minh họa bừa bãi).

---

## Tính năng chính

### Bản đồ 4.000 năm trên trang chủ
- Phủ kín nền trang chủ (tông sơn then, nét vàng quỳ) đi qua **9 thời kỳ** từ *Văn Lang – Âu Lạc* đến *Nhà Nguyễn* (trước năm 1858) và khép lại bằng khung **Việt Nam ngày nay**.
- Gồm **37 địa danh** (kinh đô, trận đánh, di tích) kèm mô tả ngắn và nguồn sử liệu; thể hiện đầy đủ **Quần đảo Hoàng Sa**, **Quần đảo Trường Sa** và **Biển Đông**.
- Vẽ bằng Canvas và SVG tự dựng (không dùng thư viện bản đồ ngoài), tự sáng thẻ nhân vật ứng với từng thời kỳ.

### Bốn danh nhân khóa mốc thời đại

| Danh nhân | Mốc "hiện tại" | Xưng hô (tự xưng / gọi người dùng) | Trận sa bàn gắn kèm |
|---|---|---|---|
| **Ngô Quyền** (`ngo-quyen`) | Xuân Kỷ Hợi 939 (Cổ Loa) | `ta` / `khách` | Bạch Đằng 938 (5 giai đoạn) |
| **Trần Hưng Đạo** (`tran-hung-dao`) | Hạ Canh Tý 1300 (Vạn Kiếp) | `ta` / `túc hạ` | Bạch Đằng 1288 (5 giai đoạn) |
| **Nguyễn Trãi** (`nguyen-trai`) | Kỷ Mùi 1439 (Côn Sơn) | `lão phu` / `hiền hữu` | Chi Lăng – Xương Giang 1427 (5 giai đoạn) |
| **Quang Trung** (`quang-trung`) | Tân Hợi 1791 (Phú Xuân) | `trẫm` / `khanh` | Ngọc Hồi – Đống Đa 1789 (6 giai đoạn) |

- Mỗi nhân vật chỉ biết sự kiện xảy ra tới mốc thời đại của mình, giữ văn phong riêng và không bàn chính trị hiện đại.
- Hệ thống chèn tự động **26 thẻ sự thật** theo chủ đề khi câu hỏi chạm sự kiện lịch sử, kết hợp hậu xử lý sửa Can–Chi theo năm dương lịch, lọc ký tự chữ Hán/CJK lọt dòng và lưới an toàn xưng hô.

### AI Đạo diễn và minh họa 4 tầng
Song song với luồng trả lời chữ, một mô hình **AI Đạo diễn** chọn minh họa theo thứ tự ưu tiên nghiêm ngặt (lỗi minh họa không làm gián đoạn cuộc trò chuyện):

1. **Sa bàn trận đánh động:** 4 trận đánh với **21 giai đoạn** SVG tự dựng theo dữ liệu đã duyệt sử, có hoạt ảnh lia khung nhìn, mũi tên tiến công/rút lui, chú giải và chế độ xem lớn.
2. **Ảnh tư liệu Wikimedia Commons:** Kho **19 chủ đề / 33 ảnh** đã kiểm duyệt, nhúng trực tiếp từ Wikimedia, luôn hiển thị chú thích, tác giả, giấy phép và liên kết gốc.
3. **Tranh AI dự phòng:** Khi không có sa bàn hay ảnh phù hợp, server gọi Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`) và kiểm duyệt lại bằng Gemini Vision trước khi hiển thị; luôn gắn nhãn *"Tranh minh họa do AI vẽ — không phải tư liệu lịch sử"*.
4. **Không minh họa:** Khi không có tư liệu đủ chính xác (thà không có còn hơn sai).

> *Ghi chú:* Tính năng minh họa video (Phase 4) đã được gỡ khỏi nhánh `main` từ Phase 8 để chuyển sang sa bàn trận đánh; mã nguồn cũ được lưu tại nhánh `video-luu`.

### Đồ họa và âm thanh
- **Đồ họa:** Intro và chuyển cảnh rồng lửa bằng WebGL2 thuần chạy trong Web Worker (`OffscreenCanvas`), nền trống đồng Đông Sơn tải lười, 4 chân dung phong cách sơn mài tĩnh, tôn trọng `prefers-reduced-motion`.
- **Âm thanh và giọng đọc:** 2 hiệu ứng âm thanh CC0 (tiếng rồng gầm, tiếng lửa cháy) đồng bộ với chuyển cảnh; giọng đọc AI nam trầm (`Charon`, Gemini TTS phát luồng PCM 24 kHz) chỉnh nhẹ tốc độ theo nhân vật; lời chào mở đầu 4 nhân vật thu sẵn dạng MP3 tĩnh; có bộ nhớ đệm nghe lại và công tắc tắt/bật độc lập cho tiếng hiệu ứng và giọng đọc.

### Tài khoản, lịch sử và thanh điều hướng
- Thanh trên cùng tích hợp đầy đủ: **Trò chuyện**, **Lịch sử** (hỗ trợ nhiều cuộc trò chuyện cho mỗi nhân vật, tìm/mở lại/xóa từng cuộc), **Giới thiệu**, **Góp ý** (mở ứng dụng email `mailto:` điền sẵn mẫu), **Cài đặt** (âm thanh, giọng đọc, cỡ chữ).
- Theo thiết kế cập nhật ngày 24/12/2026 ([`docs/phase12/thay-doi-24-12.md`](docs/phase12/thay-doi-24-12.md)), ứng dụng **không dùng cơ sở dữ liệu ngoài, không dùng đăng nhập Google và không gửi email từ máy chủ**. Tài khoản (tên + mật khẩu băm PBKDF2) và toàn bộ lịch sử nằm trên `localStorage` của trình duyệt; máy chủ chỉ cấp cookie phiên `dvhk_phien` (HttpOnly, SameSite=Lax, ký HMAC) để bảo vệ các API AI.

---

## Cài đặt và chạy trên máy

### Yêu cầu môi trường
- **Node.js `>= 20.9.0`** (khuyến nghị **Node 24** theo [`.node-version`](.node-version)).
- Khóa API miễn phí từ [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) và [Cloudflare Workers AI](https://dash.cloudflare.com/) (nếu muốn bật vẽ tranh AI dự phòng).

### Các bước chạy nhanh

```bash
# 1. Tải mã nguồn và cài gói phụ thuộc
git clone https://github.com/yazfboy/daiviethoaky-v2.git
cd daiviethoaky-v2
npm install

# 2. Tạo file biến môi trường từ mẫu rồi điền khóa thật
cp .env.example .env
# (Trên Windows PowerShell: Copy-Item .env.example .env)

# 3. Chạy môi trường phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`. Để chạy bản production trên máy:

```bash
npm run build
npm start
```

> **Lưu ý về đăng nhập trên máy cục bộ:** Trình duyệt chỉ cho phép Web Crypto API (băm mật khẩu PBKDF2) trong ngữ cảnh bảo mật (`https://` hoặc `http://localhost`). Nếu mở bằng địa chỉ IP mạng LAN (ví dụ `http://192.168.x.x:3000`), bước tạo tài khoản và đăng nhập sẽ không hoạt động.

### Biến môi trường chính

Xem danh sách đầy đủ và chú thích chi tiết trong [`.env.example`](.env.example).

| Biến / Nhóm biến | Bắt buộc | Mô tả |
|---|---|---|
| `GEMINI_API_KEYS` | Có | Danh sách khóa Gemini phân tách bằng dấu phẩy (tự xoay vòng khi chạm hạn mức). |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Khi dùng tranh AI | Thông tin Cloudflare Workers AI để vẽ tranh dự phòng (`flux-1-schnell`). |
| `GEMINI_MODEL`, `GEMINI_THINKING_LEVEL`, `GEMINI_TEMPERATURE` | Tùy chọn | Cấu hình model chat (mặc định `gemini-3.5-flash-lite`, mức suy nghĩ `minimal`). |
| `DIRECTOR_*` | Tùy chọn | Model AI Đạo diễn (`gemini-3.1-flash-lite`, dự phòng `gemini-3.5-flash-lite`) và công tắc `DIRECTOR_ENABLED`. |
| `PAINTING_*` | Tùy chọn | Model vẽ tranh, model Vision kiểm duyệt (`gemini-3.5-flash-lite`), thư mục đệm và công tắc `PAINTING_ENABLED`. |
| `TTS_*` | Tùy chọn | Khóa riêng `TTS_GEMINI_API_KEYS`, model giọng đọc (`gemini-3.8-flash-lite-tts` / dự phòng `gemini-3.8-flash-tts`), giọng `Charon`, công tắc `TTS_ENABLED`. |
| `RATE_LIMIT_*` | Tùy chọn | Bật/tắt và chỉnh ngưỡng giới hạn tần suất cho `CHAT`, `DIRECTOR`, `PAINTING`, `TTS`, `LOGIN`. |
| `AUTH_SECRET`, `LOG_USER_TEXT` | Tùy chọn | Khóa ký cookie phiên `dvhk_phien` (>= 32 ký tự; nếu bỏ trống sẽ tự suy ra từ khóa sẵn có) và bật/tắt ghi log câu hỏi. |

---

## Kiểm thử và đánh giá

| Lệnh | Mô tả |
|---|---|
| `npm test` | Chạy toàn bộ kiểm thử đơn vị bằng Vitest (**21 file / 223 test**, không cần gọi mạng). |
| `npm run typecheck` | Kiểm tra kiểu TypeScript (`tsc --noEmit`). |
| `npm run eval` | Chạy bộ đánh giá chất lượng nhập vai và độ chính xác sử liệu (61 câu hỏi, cần khóa Gemini). |
| `npm run eval:director` | Chạy bộ đánh giá AI Đạo diễn (ảnh 32, sa bàn 43, quyết định vẽ tranh 16, cần khóa AI). |
| `npm run do:chu-dau` | Đo thời gian ra chữ đầu (TTFT) trực tiếp trên server đang chạy (`scripts/do-chu-dau.mjs`). |

---

## Triển khai

Dự án triển khai công khai theo mô hình hai lớp:

- **Ứng dụng chính trên Render ([`render.yaml`](render.yaml)):** Web Service gói miễn phí, chọn **vùng Oregon (Mỹ)** vì Gemini từ chối IP Render Singapore (`FAILED_PRECONDITION`). Cấu hình build `npm ci && npm run build:render`, chạy `npm start`, kiểm tra sức khỏe tại `/api/health`. Chỉ cần khai báo 3 biến bí mật (`GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`); Render tự sinh `PAINTING_BRIEF_SECRET`.
- **Trang cổng vào trên GitHub Pages (`gateway/` & [`.github/workflows/pages.yml`](.github/workflows/pages.yml)):** Trang tĩnh nhẹ giúp giữ màn chờ thân thiện khi máy chủ Render đang ngủ đông và tự chuyển tiếp sang ứng dụng khi `/api/health` sẵn sàng. Có thể đổi URL đích qua biến Actions `APP_URL`.

Xem hướng dẫn từng bước tại [`docs/huong-dan-trien-khai.md`](docs/huong-dan-trien-khai.md).

---

## Cấu trúc dự án và tài liệu

```text
.
├── gateway/                   # Trang cổng vào tĩnh đăng trên GitHub Pages
├── public/                    # Logo, chân dung sơn mài, âm thanh CC0 & lời chào tĩnh, font Hina Mincho
├── src/
│   ├── app/                   # Next.js App Router: trang chủ, trò chuyện, đăng nhập, lịch sử, giới thiệu & API routes
│   ├── components/            # Giao diện chat, bản đồ 4.000 năm, sa bàn SVG, motion rồng lửa WebGL2, topbar
│   ├── lib/                   # Dữ liệu nhân vật, bản đồ, sa bàn, kho ảnh Wikimedia, protocol & client/server logic
│   └── proxy.ts               # Chặn truy cập trang cần phiên đăng nhập
├── eval/                      # Bộ câu hỏi đánh giá nhập vai và AI Đạo diễn
├── scripts/                   # Script dựng nền bản đồ/sa bàn và đo TTFT
├── tests/                     # 21 file kiểm thử Vitest (223 test)
├── docs/                      # Tài liệu thiết kế, sử liệu, âm thanh, triển khai và kịch bản demo
├── render.yaml                # Render Blueprint triển khai máy chủ
└── .github/workflows/         # Workflow tự động đăng trang cổng GitHub Pages
```

### Tài liệu tham khảo trong kho

| Tài liệu | Nội dung |
|---|---|
| [`docs/huong-dan-trien-khai.md`](docs/huong-dan-trien-khai.md) | Hướng dẫn triển khai Render (Oregon) và GitHub Pages chi tiết. |
| [`docs/kich-ban-demo.md`](docs/kich-ban-demo.md) | Kịch bản demo 6–7 phút đủ 4 nhân vật, câu hỏi dự phòng và xử lý sự cố. |
| [`docs/ho-so-nhan-vat.md`](docs/ho-so-nhan-vat.md) | Hồ sơ lịch sử, mốc thời đại, giọng điệu và quy tắc của 4 danh nhân. |
| [`docs/ban-do/README.md`](docs/ban-do/README.md) · [`thoi-ky.md`](docs/ban-do/thoi-ky.md) | Kiến trúc bản đồ 4.000 năm và dữ liệu 9 thời kỳ / 37 địa danh. |
| [`docs/sa-ban/README.md`](docs/sa-ban/README.md) | Quy ước ký hiệu, địa lý và nguồn sử liệu của 4 trận sa bàn. |
| [`docs/am-thanh.md`](docs/am-thanh.md) | Nguồn âm thanh CC0, cơ chế Gemini TTS và lời chào thu sẵn. |
| [`docs/chan-dung.md`](docs/chan-dung.md) | Cách tạo, kiểm sử và giấy phép 4 chân dung sơn mài tĩnh. |
| [`docs/phase12/thay-doi-24-12.md`](docs/phase12/thay-doi-24-12.md) | Cập nhật kiến trúc tài khoản cục bộ và quyền riêng tư ngày 24/12/2026. |
| [`STATUS.md`](STATUS.md) · [`PLAN.md`](PLAN.md) | Trạng thái từng phase, số đo kiểm thử và kế hoạch tổng thể. |

---

## Công nghệ, nguồn dữ liệu và minh bạch

- **Công nghệ cốt lõi:** Next.js 16.4 (App Router), React 19, TypeScript 7, Tailwind CSS 4, Motion 15, `@google/genai`, Cloudflare Workers AI (`flux-1-schnell`), WebGL2 (`OffscreenCanvas`), Web Audio API.
- **Ghi công dữ liệu và tài nguyên mở:**
  - *Bản đồ 4.000 năm:* [Natural Earth](https://www.naturalearthdata.com) lớp `admin_0_countries_vnm` (công vực) và độ cao AWS Terrain Tiles.
  - *Nền sa bàn trận đánh:* [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0) và dữ liệu độ cao SRTM của NASA/USGS (công vực).
  - *Ảnh tư liệu:* [Wikimedia Commons](https://commons.wikimedia.org) (nhúng trực tiếp, giữ nguyên tên tác giả và giấy phép trên từng ảnh).
  - *Âm thanh hiệu ứng:* `DRAGON_ROAR.wav` ([JoelAudio](https://freesound.org/people/JoelAudio/sounds/85568/)) và `fire-whoosh.wav` ([hnhnh](https://freesound.org/people/hnhnh/sounds/244926/)) trên Freesound (CC0 1.0).
  - *Chữ viết và chân dung:* Font Hina Mincho & Literata (SIL Open Font License 1.1); 4 chân dung sơn mài tạo cục bộ bằng mô hình FLUX.2 [klein] (Apache 2.0).
- **Lưu ý minh bạch và quyền riêng tư:**
  - Ứng dụng dành cho người dùng **từ 18 tuổi trở lên** (xác nhận khi tạo tài khoản).
  - Mọi lời thoại, giọng đọc và tranh vẽ dự phòng đều do AI tạo ra và có thể sai lệch chi tiết lịch sử; người dùng nên đối chiếu lại sách sử với thông tin quan trọng. Chân dung nhân vật là tranh minh họa cách điệu, không phải chân dung thật.
  - Câu hỏi của bạn được gửi qua máy chủ Render tới dịch vụ AI của Google (gói miễn phí có thể được dùng để cải tiến mô hình), vì vậy **không nhập thông tin cá nhân nhạy cảm**. Tài khoản và lịch sử trò chuyện chỉ nằm trên trình duyệt của bạn và có thể xóa bất cứ lúc nào trong ứng dụng.

---

## Tác giả và giấy phép

- **Tác giả:** Đào Trọng Sơn — liên hệ qua email [controltrongson@gmail.com](mailto:controltrongson@gmail.com).
- **Giấy phép:** Mã nguồn phát hành theo giấy phép **MIT** (các tài nguyên và dữ liệu bên thứ ba tuân theo giấy phép tương ứng đã nêu ở mục trên).
