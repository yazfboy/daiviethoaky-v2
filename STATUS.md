# STATUS.md — Đại Việt Họa Ký

## Trạng thái các Phase
- Phase 1 (khung web, chọn nhân vật, chat stream): **Đã xong** (QA: PASS AC)
- Phase 2 (đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử): **Đã xong** (QA: PASS AC lần 7)
- Phase 3 (AI Đạo diễn + minh họa ảnh tư liệu có ghi nguồn): **Đã xong** (QA: PASS AC lần đầu)
- Phase 4 (video: công tắc, tìm và cắt lúc hỏi): **Đã xong, đã gỡ ở Phase 8** (code ở nhánh `video-luu`)
- Phase 4.5 (chuyển AI sang FreeLLMAPI): **Đã hủy** (nhánh `phase-4.5-huy`, không dùng lại)
- Phase 5 (tranh AI dự phòng): **Đã xong** (QA: PASS AC lần 3)
- Phase 6 (motion & humanize): **Đã xong** (QA: PASS AC lần 2)
- Phase 7 (ổn định, giới hạn tần suất, 18+, Render + cổng github.io): **Đã xong** (merge `ac1adce`; chủ dự án chốt 06/12/2026)
- Phase 8 (sa bàn trận đánh động thay video): **QA PASS AC lần 2 (07/12/2026, chạy ở máy)**; còn mở AC10 (demo 2 lần trên Render) và vẽ tranh mới
- Phase 9 (logo DVHK, intro rồng lửa, rồng chuyển cảnh, chân dung): **Đã xong** (QA PASS AC lần 1, merge `main` 08/12/2026)
- Phase 10 (âm thanh: tiếng rồng/lửa, giọng đọc AI, lời chào tĩnh, nút điều khiển): **QA PASS AC lần 1 (08/12/2026, chạy ở máy)**; chờ chủ dự án duyệt AC5 (12 câu), AC10 (điện thoại thật), AC12 (quay màn hình có tiếng)
- Phase 11 (bản đồ 4.000 năm trên trang chủ): **Đã xong** (QA PASS AC lần 3 trên `ca840fe`, 24/12/2026; merge `main` `a043de3`); sau đó chủ dự án đổi bản đồ thành phủ kín nền trang (`be59556`), phần này **chưa QA**
- Phase 12 (thanh trên cùng, tài khoản trên máy, nhiều cuộc trò chuyện, Lịch sử, Giới thiệu, Góp ý, Cài đặt): **chủ dự án duyệt merge 24/12/2026**; Coder đã kiểm ở máy, **QA chưa chạy**. Thiết kế đổi so với `PLAN.md`: xem `docs/phase12/thay-doi-24-12.md`

## Stack & Lệnh chạy
- Next.js 16.4 (App Router, Route Handler) + React 19 + TypeScript 7; Node 24 (`.node-version`, tối thiểu 20.9); Tailwind CSS 4 (`@layer components`); `motion` 15 (`LazyMotion` + `m`); font tiêu đề Hina Mincho tự host (`public/fonts`), chữ thường Literata (`next/font`); Web Audio API thuần cho âm thanh
- AI: Gemini qua `@google/genai` (key pool) + Cloudflare Workers AI REST (`flux-1-schnell`, `steps: 3`). Chat `gemini-3.5-flash-lite`; đạo diễn `gemini-3.1-flash-lite` (dự phòng `gemini-3.5-flash-lite`); kiểm tranh Vision & eval `gemini-3.5-flash-lite`; giọng đọc `gemini-3.8-flash-lite-tts` giọng `Charon` (dự phòng `gemini-3.8-flash-tts`)
- Local: `npm install` → chép `.env.example` thành `.env` (`GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) → `npm run dev` hoặc `npm run build && npm start` → http://localhost:3000
- Public: `https://dai-viet-hoa-ky.onrender.com` (Render Free, Oregon, `render.yaml`, Manual Deploy, `npm ci && npm run build:render`, `/api/health`); cổng `https://yazfboy.github.io/daiviethoaky-v2/` (`gateway/`, `?vao=/tro-chuyen/<id>`)
- `npm test` (Vitest, 21 file / 223 test) · `npm run typecheck` · `npm run eval` (61 câu) · `npm run eval:director` (ảnh 32, sa bàn 43, tranh 16) · `npm run do:chu-dau`
- `.env` chỉ ở server, KHÔNG commit. Tùy chọn: `PAINTING_*`, `DIRECTOR_*`, `TTS_*` (`TTS_GEMINI_API_KEYS`, `TTS_MODEL`, `TTS_FALLBACK_MODEL`, `TTS_VOICE`, `TTS_ENABLED`), `RATE_LIMIT_ENABLED`, `RATE_LIMIT_<CHAT|DIRECTOR|PAINTING|TTS|LOGIN>`, `AUTH_SECRET` (không khai thì suy ra từ khóa có sẵn), `LOG_USER_TEXT`

## Bản đồ file/thư mục chính (toàn dự án)
- `src/proxy.ts` (chặn trang cần đăng nhập) · `src/app/`: `page.tsx`, `tro-chuyen/[characterId]/page.tsx`, `dang-nhap/`, `lich-su/`, `gioi-thieu/`, `not-found.tsx`, `layout.tsx`, `globals.css`, `icon.png`, `apple-icon.png`
- `src/app/api/`: `chat` (NDJSON), `director`, `painting`, `paintings/[id]`, `paintings/check`, `tts` (stream PCM 24 kHz), `auth/vao`, `auth/dang-xuat`, `health`
- `src/components/`: `topbar/` (thanh trên cùng và các hộp thoại), `banDo/`, `DataNotice`, `ChatScreen`, `IllustrationPanel`, `MediaViewer`, `MediaCredit`, `AiNotice`, `Portrait`, `ConsentDialog`, `DataNoticeLink`, `AudioControls`; `saBan/`; `motion/` (`Intro`, `IntroDragon`, `PageTransition`, `rong/`, `DrumBackdrop`, `DrumStar`); `home/Emblem`
- `src/lib/`: `characters`, `chatProtocol`, `directorProtocol`, `paintingProtocol`, `ttsProtocol`, `ttsNormalize`, `guardProtocol`, `authProtocol`, `history`, `feedback`, `contact`, `textSize`, `text`; `banDo/`; `media/`; `saBan/`; `ui/`
- `src/lib/server/`: `keyPool` (pool riêng cho chat & TTS), `gemini`, `chatStream`, `conversation`, `director`, `tts`, `rateLimit`, `requestGuard`, `auth`, `sessionToken`, `personas/`, `painting/`
- `src/lib/client/`: `account`, `historyStore`, `textSizePref`, `chatClient`, `chatStorage` (lịch sử cũ trước Phase 12), `directorClient`, `paintingClient`, `apiStatus`, `consent`, `pacer`, `audioPrefs`, `sfxPlayer`, `voicePlayer`
- `public/`: `nhan-dien/`, `rong/`, `chan-dung/`, `am-thanh/` (`rong-gam.mp3`, `lua-chay.mp3`, `chao/*.mp3`), `fonts/` · `gateway/` · `render.yaml` · `docs/` (`am-thanh.md`, `kich-ban-demo.md`, `ho-so-nhan-vat.md`, `sa-ban/`, `chan-dung.md`, `phase6/`–`phase9/`) · `eval/` · `scripts/` · `tests/` · `data/` (gitignore)

## Thư viện & Quyết định kỹ thuật quan trọng (cộng dồn)
- Khóa API chỉ ở `src/lib/server/*`; lỗi minh họa hay giọng đọc không làm hỏng lời thoại. Đạo diễn gọi sau chữ đầu (tối đa 1,5 s); TTS chỉ gọi sau khi nhận trọn câu đầu để không chậm TTFT
- Thứ tự minh họa: `sa bàn → ảnh tư liệu → tranh AI → không minh họa`. Ảnh chỉ Wikimedia Commons (CSP `img-src`); sa bàn 4 trận / 21 giai đoạn SVG tự vẽ, dữ liệu duyệt sử; tranh AI tối đa +2 gọi AI (FLUX + Gemini Vision), trần 100 MB / 300 tranh, nhãn rõ ràng
- Lượt cũ có video (Phase 4): chỉ hiện thẻ link YouTube, không iframe
- Giao diện & chuyển động: intro ≤ 5 s, nền trống nạp sau `load` + idle; rồng lửa WebGL2 thuần trong Worker (`OffscreenCanvas`), vào chat ≤ 1,2 s; `prefers-reduced-motion`: không intro, không nạp rồng/tiếng rồng; chân dung 4 ảnh sơn mài tĩnh có ghi chú không phải chân dung thật; `compress: true`; cache 7 ngày cho `nhan-dien|rong|chan-dung|am-thanh`
- Bảo vệ & vận hành (Phase 7): xác nhận 18+ (từ Phase 12 nằm ở bước tạo tài khoản); giới hạn tần suất theo tài khoản + IP (chat 6/phút, đạo diễn 8/phút, tranh 3/10 phút, TTS 12/phút); lưới an toàn xưng hô Nguyễn Trãi (`text.ts`)
- Âm thanh (Phase 10): 2 file SFX CC0 Freesound (`rong-gam.mp3` 50,8 KB, `lua-chay.mp3` 89,3 KB) khớp mốc rồng intro/vào chat, fade-out trước `"end"`, tải lười (0 request tiếng trên trang chủ khi chưa tương tác); intro có nút loa không kích hoạt bỏ qua; mặc định SFX BẬT, giọng đọc TẮT (nhớ độc lập ở `localStorage`)
- Giọng đọc (Phase 10): Google Gemini TTS (`gemini-3.8-flash-lite-tts` + dự phòng `gemini-3.8-flash-tts`, giọng `Charon`), chỉnh nhẹ tốc độ 4 nhân vật (`1.00 / 0.96 / 0.98 / 1.03`), tách câu đầu + gom câu sau để tiết kiệm hạn mức, chuẩn hóa năm/số/La Mã/bỏ ký hiệu (`ttsNormalize.ts`); lời chào 4 nhân vật thu sẵn tĩnh (`public/am-thanh/chao/*.mp3`); cache 15 lượt trong phiên để Nghe lại không gọi `/api/tts`; lỗi/hết hạn mức hiện dấu nhỏ "Giọng đọc tạm nghỉ"
- Tài khoản & lịch sử (Phase 12): không có cơ sở dữ liệu. Tài khoản (tên, mật khẩu băm PBKDF2) và lịch sử nằm trong `localStorage`, tách theo tài khoản, không bao giờ tự xóa; máy chủ chỉ cấp cookie `dvhk_phien` ký HMAC cho một mã ngẫu nhiên, API AI không có phiên trả 401. Mã cuộc nằm trên URL (`?c=`). Góp ý mở ứng dụng mail (`mailto:`, địa chỉ ở `src/lib/contact.ts`)
- Bản đồ trang chủ (Phase 11): là nền trang (tông sơn then, nét vàng), phủ kín từ thanh trên cùng tới chân trang, từ 1280 px nằm dưới các thẻ, màn hẹp bắt đầu dưới 4 thẻ; sau khối chữ nền dịu xuống bằng mặt nạ. Dữ liệu 9 thời kỳ / 37 điểm soạn ở `docs/ban-do/thoi-ky.md` (đã duyệt), sinh ra `src/lib/banDo/thoiKy.ts` bằng `scripts/ban-do/tu-tai-lieu.mjs`, không sửa tay; nền `nen.json` dựng bằng `scripts/ban-do/dung-nen.mjs` từ Natural Earth lớp quan điểm Việt Nam + AWS Terrain Tiles
- Bản đồ vẽ canvas mỗi khung một lần, lúc lia chỉ dời bằng CSS transform; gói tải lười ~95 KB gzip (giới hạn 120), lỗi thì giữ chữ giới thiệu và tự tải lại; `sessionStorage` `dvhk-bando` = đã xem chuỗi chữ → bản đồ; `html[data-sang]` làm sáng thẻ nhân vật; focus còn trên điểm thì không tự chạy. Khung cả nước phải có tên Hoàng Sa, Trường Sa, Biển Đông; khung vùng thấy quần đảo nào phải ghi tên quần đảo ấy (test kiểm)

## Mock tạm / Nợ kỹ thuật / Điểm lệch PLAN.md
- Phase 11 còn: khựng 0,1–0,2 s ở lần lia đầu; giảm chuyển động vẫn còn hiệu ứng 0,15–0,2 s ở chấm mốc và nút; màn 320×568 nút trò chuyện của thẻ Chi Lăng phải cuộn 17 px; 11 nguồn sử còn nhãn "cần đối chiếu" trong tài liệu; chưa thử điện thoại thật/Safari/Firefox. QA chấm trước khi có Phase 12, bản gộp do Coder kiểm
- Phase 12 còn: `PLAN.md` và AC vẫn mô tả đăng nhập Google, cơ sở dữ liệu, mail (đã bỏ); QA chưa chạy; tạo tài khoản và đăng nhập chỉ chạy ở `https` hoặc `localhost`; quên mật khẩu không lấy lại được; lịch sử không mã hóa, Safari iOS có thể tự xóa khi lâu không vào
- Phase 10 còn: QA chưa test trực tiếp AC1, AC8 (Coder đã kiểm ở máy); chủ dự án chưa chấm AC5 (12 câu), chưa kiểm AC10 (điện thoại thật Chrome Android & Safari iOS), AC12 (quay màn hình có tiếng desktop/điện thoại) và chưa chạy đo A/B chữ đầu cùng một lần giữa bản Phase 9 và Phase 10
- Phase 8 còn: AC10 (demo 2 lần trên Render); bộ tranh và AC vẽ tranh Phase 5 chưa được QA kiểm; 07/12 bộ tranh có 2/3 lần lọt điều cấm qua bước kiểm Vision
- Phase 9 còn: chưa thử điện thoại thật/Safari/Firefox; giáp, khăn thế kỷ X và XIII là phỏng dựng; mặt trống sau rồng bay còn vài vệt nhòe
- Render không tự deploy dù `autoDeployTrigger: commit`; `YOUTUBE_API_KEYS`, `VIDEO_BRIEF_SECRET` trên Render chưa dọn; Render Free ngủ sau 15 phút (~20 s dậy), khởi động lại mất `data/`, key pool và rate limiter ở bộ nhớ tiến trình
- Sa bàn 1427 ở điện thoại: giai đoạn 3 tên quân che một phần mũi tên, giai đoạn 5 ẩn tên lũy quân Minh; trận 1427 chưa có ảnh dự phòng
- `gemini-3.1-flash-lite` và Gemini chat thỉnh thoảng 503/chập chờn; Gemini TTS gói miễn phí giới hạn chặt theo khóa (~2–3 RPM/khóa, bù bằng xoay 5 khóa + dự phòng `gemini-3.8-flash-tts` + gom câu)
- Số đo Phase 11 (24/12, QA, trước khi phủ kín nền): Lighthouse mobile `/` trung vị 65 (bản cũ cùng máy 54), A11y 100, CLS 0, tương phản chữ dải mốc thấp nhất 5,43:1
- Số đo Phase 10 (08/12): `npm test` 171/171; Lighthouse mobile `/` 91 (QA 81), chat 90 (QA 81), A11y 100, CLS 0, 0 file tiếng tải trước trên `/`; TTFB `/api/tts` 0,56–1,21 s
- Số đo mốc trước: Phase 9 LH 91/92 (QA 81/81); Phase 8 `eval` 61/61, đạo diễn sa bàn 43/43, ảnh 32/32, QĐ tranh 16/16; Phase 5 Vision 9/10, 0 vi phạm
