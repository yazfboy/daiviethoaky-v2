# STATUS.md — Đại Việt Họa Ký

## Trạng thái các Phase
- Phase 1 (khung web, chọn nhân vật, chat stream): **Đã xong** (QA: PASS AC)
- Phase 2 (đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử): **Đã xong** (QA: PASS AC lần 7)
- Phase 3 (AI Đạo diễn + minh họa ảnh tư liệu có ghi nguồn): **Đã xong** (QA: PASS AC lần đầu)
- Phase 4 (video: công tắc, tìm và cắt lúc hỏi): **Đã xong** (QA: PASS AC lần 2); PLAN mới cho gỡ ở Phase 8, code cất ở nhánh `video-luu`
- Phase 4.5 (chuyển AI sang FreeLLMAPI): **Đã hủy** (nhánh `phase-4.5-huy`, không dùng lại)
- Phase 5 (tranh AI dự phòng): **Đã xong** (QA: PASS AC lần 3)
- Phase 6 (motion & humanize): **Đã xong** (QA: PASS AC lần 2)
- Phase 7 (ổn định, giới hạn tần suất, 18+, chỉ mục YouTube Data API, Render + cổng github.io): **Đã xong** (merge `ac1adce`; QA lần 1 PASS AC (Local), lần 2 kiểm trên URL public sau khi chuyển Oregon; chủ dự án chốt 06/12/2026; AC1 đổi "vùng Singapore" thành "vùng Oregon", chủ dự án duyệt)
- Phase 8 (sa bàn trận đánh động thay video): **Đang làm** (bước 1: đề xuất)

## Stack & Lệnh chạy
- Next.js 16.4 (App Router, Route Handler) + React 19 + TypeScript 7; Node 24 (`.node-version`, tối thiểu 20.9); Tailwind CSS 4 (class riêng trong `@layer components`); `motion` 15 (`motion/react`, LazyMotion + `m`); font tiêu đề Hina Mincho tự host (`public/fonts`), chữ thường Literata qua `next/font`
- AI: Gemini gọi thẳng qua `@google/genai` (key pool) + Cloudflare Workers AI REST (`@cf/black-forest-labs/flux-1-schnell`, `steps: 3`). Chat `gemini-3.5-flash-lite`; đạo diễn `gemini-3.1-flash-lite` (dự phòng `gemini-3.5-flash-lite`); cắt video `gemini-3.1-flash-lite`; kiểm định video, kiểm tranh Vision, giám khảo eval `gemini-3.5-flash-lite`
- Local: `npm install` → chép `.env.example` thành `.env` (`GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `YOUTUBE_API_KEYS`) → `npm run dev` hoặc `npm run build` + `npm start` → http://localhost:3000
- Public: app `https://dai-viet-hoa-ky.onrender.com` (Render Free, vùng Oregon, `render.yaml`, push `main` tự deploy, build `npm ci && npm run build:render`, kiểm `/api/health`); cổng `https://yazfboy.github.io/daiviethoaky-v2/` (`gateway/`, `.github/workflows/pages.yml`, vào thẳng bằng `?vao=/tro-chuyen/<id>`)
- `npm test` (Vitest, 16 file / 186 test) · `npm run typecheck`
- `npm run eval` (nhập vai 61 câu → `eval/ket-qua.md`, lọc `EVAL_ONLY`) · `npm run eval:director` (ảnh 32 câu → `ket-qua.md`, video 24 → `ket-qua-video.md`, tranh 16 → `ket-qua-tranh.md`; lọc `DIRECTOR_EVAL_ONLY`/`DIRECTOR_EVAL_CASES`, bỏ `DIRECTOR_EVAL_SKIP_VIDEO=1`/`DIRECTOR_EVAL_SKIP_PAINTING=1`)
- `npm run video:index` (YouTube Data API) · `npm run video:prepare` (bước build Render: lấy chỉ mục từ bản đang chạy qua `/api/video-index` rồi cập nhật) · `npm run do:chu-dau` (`DO_CHU_DAU_CHE_DO=anh|video|tranh`, `BASE_URL_OFF`) → `eval/do-chu-dau*.md`
- `.env` chỉ ở server, KHÔNG commit. Tùy chọn: `PAINTING_*`, `VIDEO_*`, `DIRECTOR_*`, `RATE_LIMIT_ENABLED`, `RATE_LIMIT_<CHAT|DIRECTOR|VIDEO|PAINTING>`, `LOG_USER_TEXT`; Render tự sinh `VIDEO_BRIEF_SECRET`, `PAINTING_BRIEF_SECRET`

## Bản đồ file/thư mục chính (toàn dự án)
- `src/app/`: `page.tsx` (bình phong 4 tấm), `tro-chuyen/[characterId]/page.tsx`, `not-found.tsx`, `layout.tsx`, `globals.css` (token màu, intro, trống, bình phong, ấn) · `src/instrumentation.ts` (nạp và làm mới chỉ mục video lúc khởi động)
- `src/app/api/`: `chat` (NDJSON), `director` (`{shot, reason, video?, painting?}` + ký HMAC), `video`, `painting`, `paintings/[id]`, `paintings/check`, `consent` (cookie 18+), `health`, `video-index`
- `src/components/`: `ChatScreen.tsx`, `IllustrationPanel.tsx`, `MediaViewer.tsx`, `MediaCredit.tsx`, `AiNotice.tsx`, `ConsentDialog.tsx`, `DataNoticeLink.tsx`, `VideoIllustration.tsx`, `VideoToggle.tsx`; `motion/` (`Intro`, `PageTransition`, `DrumBackdrop`, `DrumStar`, `afterLoad`, `motionFeatures`); `home/Emblem.tsx`
- `src/lib/`: `characters.ts`, `chatProtocol.ts`, `directorProtocol.ts`, `videoProtocol.ts`, `paintingProtocol.ts`, `guardProtocol.ts`, `text.ts`; `media/` (`catalog.ts` 19 chủ đề / 33 ảnh, `types.ts`, `urls.ts`, `painting.ts`, `video.ts`, `videoText.ts`, `smallTalk.ts`, `video-sources.json`); `ui/`
- `src/lib/server/`: `keyPool.ts`, `gemini.ts`, `chatStream.ts`, `conversation.ts`, `director.ts`, `rateLimit.ts`, `requestGuard.ts`, `personas/` (+ `topicCards.ts`); `video/` (`pipeline`, `videoAi`, `videoIndex`, `indexBuilder`, `indexTransfer`, `videoCache`, `briefSign`); `painting/` (`pipeline`, `paintingAi`, `paintingStore`, `eraStyle`, `briefSign`)
- `src/lib/client/`: `chatClient.ts`, `chatStorage.ts`, `directorClient.ts`, `videoClient.ts`, `paintingClient.ts`, `videoSetting.ts`, `youtubeApi.ts`, `apiStatus.ts`, `consent.ts`, `pacer.ts`
- `gateway/` (trang cổng github.io) · `render.yaml` · `docs/` (`kich-ban-demo.md`, `kiem-tra-trang-thai.md`, `huong-dan-trien-khai.md`, `ho-so-nhan-vat.md`, `phase6/`, `phase7/`) · `eval/`, `eval/dao-dien/` · `scripts/` · `tests/`
- `data/` (gitignore): `video-index.json`, `video-cuts.json`, `paintings/`

## Thư viện & Quyết định kỹ thuật quan trọng (cộng dồn)
- Khóa API chỉ ở `src/lib/server/*`; lỗi minh họa không bao giờ làm hỏng lời thoại. Trình duyệt gọi đạo diễn sau chữ đầu (chờ tối đa 1,5 s) để không chậm TTFT
- Thứ tự lùi đang chạy: `video → ảnh tư liệu → tranh AI → không minh họa`. Đạo diễn viết đề bài video và đề bài vẽ (chỉ khi `topic === "none"`) trong CÙNG 1 lượt gọi AI, server ký HMAC
- Ảnh tư liệu: chỉ Wikimedia Commons, kho đã duyệt; CSP `img-src 'self' data: blob:` + Wikimedia + `i.ytimg.com`, `frame-src https://www.youtube-nocookie.com`
- Video (Phase 4, 7): chỉ mục dựng bằng YouTube Data API (3.049 đơn vị quota; lọc 30.682 → 568 video, ~1 MB, RAM máy chủ ~120 MB thay vì 786 MB; Render build ra 498 video); BM25 + oEmbed + tối đa 2 video, cắt fps 0.5 + kiểm định + luật cứng; cache 30 ngày / 12 giờ; IFrame `youtube-nocookie.com`; video tới muộn gắn vào lượt cũ; chỉ mục chuyển qua các lần deploy, tự làm mới ở nền khi cũ hơn 21 ngày
- Tranh AI (Phase 5): chỉ vẽ khi kho không có ảnh và câu đáng vẽ; tối đa +2 lần gọi AI (FLUX vẽ + Gemini Vision kiểm 5 lỗi cấm); giữ 30 ngày, trần 100 MB / 300 tranh (LRU); phục vụ qua `/api/paintings/[id]`, `localStorage` chỉ lưu `{id, caption}`; luôn có nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử"
- Giao diện (Phase 6): intro thuần CSS ≤ 3,2 s, chỉ lần đầu mỗi phiên; nền trống nạp sau `load` + idle, xoay bằng CSS; `prefers-reduced-motion`: không intro, nền đứng yên, đổi trang tức thì. Bong bóng chat + `IllustrationPanel` dùng `memo`, vùng lời thoại `contain: strict`, ô nhập `field-sizing: content` (dự phòng đo `scrollHeight`); `compress: true`
- Phase 7: bước 18+ kèm thông báo dữ liệu (cookie `dvhk_18`, phiên `dvhk_sid`; API trả 403 `CONSENT_REQUIRED`); giới hạn tần suất theo phiên + IP (chat 6/phút, đạo diễn 8/phút, video 4/10 phút, tranh 3/10 phút; mỗi IP cao hơn); trạng thái chờ/lỗi cho mất mạng, máy chủ khởi động lại (hỏi `/api/health` mỗi 3 s), tranh cũ đã mất; Bug #13 có lưới an toàn xưng hô Nguyễn Trãi trong `text.ts`; Bug #11 sửa luật chấm trong `eval/rules.ts`
- Chữ giao diện viết lại bằng humanizer; không dùng ký tự trang trí làm icon, không kính mờ, không chữ in hoa giãn chữ, không chuỗi nối bằng dấu chấm giữa

## Mock tạm / Nợ kỹ thuật / Điểm lệch PLAN.md
- Lệch PLAN.md mới: code và tài liệu vẫn còn phần video (công tắc, tìm/cắt, chỉ mục, `YOUTUBE_API_KEYS`, CSP YouTube); Phase 8 gỡ
- AC7 Phase 7: bộ video 3 lần 83% / 88% / 88%, nhưng lần 1 và 2 mỗi lần 1 câu SAI do phiếu kiểm định chia 1/3 (v-thd-05 Hịch tướng sĩ cắt vào đoạn MV; v-nq-05 Cổ Loa cắt vào đoạn An Dương Vương); chủ dự án giữ nguyên, hết hiệu lực khi gỡ video
- Bước kiểm tranh Gemini Vision có thể quá giờ (1/3 lượt thử trên public): app bỏ tranh, không báo lỗi; hỏi lại thì ra
- Render Free: ngủ sau 15 phút, dậy ~19–20 s (đo 06/12: 19,4 s); khởi động lại mất `data/` nên mất tranh đã vẽ và cache video; key pool, cooldown Cloudflare và giới hạn tần suất chỉ nằm trong bộ nhớ tiến trình
- Biên bản QA lượt kiểm trên URL public và số Lighthouse public (AC10 Phase 7) không lưu trong repo
- Cloudflare Workers AI miễn phí 10.000 Neurons/ngày/tài khoản (~74 tranh), xoay nhiều tài khoản bằng dấu phẩy; FLUX đôi khi thêm chữ ký/triện giả hoặc nhầm bối cảnh, bị kiểm tranh loại về "không minh họa"
- `gemini-3.1-flash-lite` hay 503/chậm; video có bật kiếm tiền vẫn có thể hiện quảng cáo YouTube
- Phase 6 còn: tiêu đề tab trang 404 đổi về "Đại Việt Họa Ký" sau khi chạy JS; CPU chậm 4 lần thì lúc chuyển trang chủ sang chat có nhịp dừng ~300 ms
- Số đo Phase 7: `npm test` 186/186, `tsc` sạch, build sạch; `npm run eval` 4 nhân vật đạt, riêng Nguyễn Trãi 3 lần đều 15/15 (lưới xưng hô sửa 0 lần); `eval:director` ảnh 32/32, tranh QĐ 16/16 + giám khảo 10/10 + 0 vi phạm, video 83% / 88% / 88%; Firefox 161 thật: ô nhập giãn đúng ở 1280 px và 375 px; public: `/api/health` khi thức 0,27 s, chữ đầu ~2 s
- Số đo Phase 6: Lighthouse mobile trung vị trang chủ 92 / chat 91, Accessibility 100, CLS 0 (QA đo 89/87); `do:chu-dau` TẮT 3,50 s / BẬT 1,22 s
- Mốc Phase 5 (ngưỡng hồi quy): `npm run eval` 61/61; `eval:director` ảnh 32/32, tranh QĐ 16/16, Vision 9/10, 0 vi phạm điều cấm
