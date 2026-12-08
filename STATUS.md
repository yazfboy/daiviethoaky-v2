# STATUS.md — Đại Việt Họa Ký

## Trạng thái các Phase
- Phase 1 (khung web, chọn nhân vật, chat stream): **Đã xong** (QA: PASS AC)
- Phase 2 (đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử): **Đã xong** (QA: PASS AC lần 7)
- Phase 3 (AI Đạo diễn + minh họa ảnh tư liệu có ghi nguồn): **Đã xong** (QA: PASS AC lần đầu)
- Phase 4 (video: công tắc, tìm và cắt lúc hỏi): **Đã xong, đã gỡ ở Phase 8** (code ở nhánh `video-luu`)
- Phase 4.5 (chuyển AI sang FreeLLMAPI): **Đã hủy** (nhánh `phase-4.5-huy`, không dùng lại)
- Phase 5 (tranh AI dự phòng): **Đã xong** (QA: PASS AC lần 3)
- Phase 6 (motion & humanize): **Đã xong** (QA: PASS AC lần 2)
- Phase 7 (ổn định, giới hạn tần suất, 18+, chỉ mục YouTube Data API, Render + cổng github.io): **Đã xong** (merge `ac1adce`; QA lần 1 PASS AC (Local), lần 2 kiểm trên URL public sau khi chuyển Oregon; chủ dự án chốt 06/12/2026; AC1 đổi "vùng Singapore" thành "vùng Oregon", chủ dự án duyệt)
- Phase 8 (sa bàn trận đánh động thay video): **QA PASS AC lần 2 (07/12/2026, chạy ở máy)**; còn mở AC10 (demo 2 lần trên Render) và các phần vẽ tranh mới, chờ hạn mức Cloudflare
- Phase 9 (logo DVHK, intro rồng lửa, rồng chuyển cảnh, chân dung): **Đã xong** trên nhánh `phase-9` (QA PASS AC lần 1, chủ dự án duyệt AC9 ngày 08/12/2026); CHƯA merge `main`, chờ AC10 Phase 8

## Stack & Lệnh chạy
- Next.js 16.4 (App Router, Route Handler) + React 19 + TypeScript 7; Node 24 (`.node-version`, tối thiểu 20.9); Tailwind CSS 4 (class riêng trong `@layer components`); `motion` 15 (`motion/react`, LazyMotion + `m`); font tiêu đề Hina Mincho tự host (`public/fonts`), chữ thường Literata qua `next/font`
- AI: Gemini gọi thẳng qua `@google/genai` (key pool) + Cloudflare Workers AI REST (`@cf/black-forest-labs/flux-1-schnell`, `steps: 3`). Chat `gemini-3.5-flash-lite`; đạo diễn `gemini-3.1-flash-lite` (dự phòng `gemini-3.5-flash-lite`); kiểm tranh Vision, giám khảo eval `gemini-3.5-flash-lite`
- Local: `npm install` → chép `.env.example` thành `.env` (`GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) → `npm run dev` hoặc `npm run build` + `npm start` → http://localhost:3000
- Public: app `https://dai-viet-hoa-ky.onrender.com` (Render Free, vùng Oregon, `render.yaml`, push `main` xong phải bấm Manual Deploy, build `npm ci && npm run build:render`, kiểm `/api/health`); cổng `https://yazfboy.github.io/daiviethoaky-v2/` (`gateway/`, `.github/workflows/pages.yml`, vào thẳng bằng `?vao=/tro-chuyen/<id>`)
- `npm test` (Vitest, 15 file / 157 test) · `npm run typecheck`
- `npm run eval` (nhập vai 61 câu → `eval/ket-qua.md`, lọc `EVAL_ONLY`/`EVAL_CASES`) · `npm run eval:director` (ảnh 32 câu → `ket-qua.md`, sa bàn 43 → `ket-qua-sa-ban.md`, tranh 16 → `ket-qua-tranh.md`; lọc `DIRECTOR_EVAL_ONLY`/`DIRECTOR_EVAL_CASES`, bỏ tranh `DIRECTOR_EVAL_SKIP_PAINTING=1`)
- `npm run do:chu-dau` (`DO_CHU_DAU_CHE_DO=anh|tranh`; `BASE_URL_OFF` ở chế độ ảnh: so bản cũ với bản mới trong một lần đo) → `eval/do-chu-dau*.md`
- `.env` chỉ ở server, KHÔNG commit. Tùy chọn: `PAINTING_*`, `DIRECTOR_*`, `RATE_LIMIT_ENABLED`, `RATE_LIMIT_<CHAT|DIRECTOR|PAINTING>`, `LOG_USER_TEXT`; Render tự sinh `PAINTING_BRIEF_SECRET`

## Bản đồ file/thư mục chính (toàn dự án)
- `src/app/`: `page.tsx` (bình phong 4 tấm), `tro-chuyen/[characterId]/page.tsx`, `not-found.tsx`, `layout.tsx`, `globals.css` (token màu, intro, trống, bình phong, chân dung), `icon.png` + `apple-icon.png`
- `src/app/api/`: `chat` (NDJSON), `director` (`{shot, reason, painting?}`, đề bài vẽ ký HMAC), `painting`, `paintings/[id]`, `paintings/check`, `consent` (cookie 18+), `health`
- `src/components/`: `ChatScreen.tsx`, `IllustrationPanel.tsx`, `MediaViewer.tsx`, `MediaCredit.tsx`, `AiNotice.tsx`, `Portrait.tsx`, `ConsentDialog.tsx`, `DataNoticeLink.tsx`; `saBan/` (`SaBanMap`, `SaBanPanel`, `SaBanViewer`, `SaBanNotes`, `glyphs`, `useSaBanData`); `motion/` (`Intro`, `IntroDragon`, `PageTransition`, `rong/` bộ máy rồng lửa: `mayRong`, `rong.worker`, `dieuKhien`, `xuong.json`, `DrumBackdrop`, `DrumStar`, `afterLoad`, `motionFeatures`); `home/Emblem.tsx`
- `src/lib/`: `characters.ts`, `chatProtocol.ts`, `directorProtocol.ts`, `paintingProtocol.ts`, `guardProtocol.ts`, `text.ts`; `media/` (`catalog.ts` 19 chủ đề / 33 ảnh, `types.ts`, `urls.ts`, `painting.ts`, `video.ts` (đọc lượt cũ), `smallTalk.ts`); `saBan/` (`catalog.ts` trận và giai đoạn, `tran/<trận>.ts` dữ liệu, `nen/*.json` nền bản đồ, `layout`, `geometry`, `terrain`, `legend`, `load`); `ui/`
- `src/lib/server/`: `keyPool.ts`, `gemini.ts`, `chatStream.ts`, `conversation.ts`, `director.ts`, `rateLimit.ts`, `requestGuard.ts`, `personas/` (+ `topicCards.ts`); `painting/` (`pipeline`, `paintingAi`, `paintingStore`, `eraStyle`, `briefSign`)
- `src/lib/client/`: `chatClient.ts`, `chatStorage.ts`, `directorClient.ts`, `paintingClient.ts`, `apiStatus.ts`, `consent.ts`, `pacer.ts`
- `public/`: `nhan-dien/` (logo), `rong/`, `chan-dung/`, `fonts/` · `scripts/rong/` (tách rồng từ logo)
- `gateway/` (trang cổng github.io, có bản logo riêng) · `render.yaml` · `docs/` (`kich-ban-demo.md`, `kiem-tra-trang-thai.md`, `huong-dan-trien-khai.md`, `ho-so-nhan-vat.md`, `sa-ban/<trận>.md` đã duyệt, `chan-dung.md`, `phase6/` đến `phase9/`) · `eval/`, `eval/dao-dien/` · `scripts/` · `tests/`
- `data/` (gitignore): `paintings/`

## Thư viện & Quyết định kỹ thuật quan trọng (cộng dồn)
- Khóa API chỉ ở `src/lib/server/*`; lỗi minh họa không bao giờ làm hỏng lời thoại. Trình duyệt gọi đạo diễn sau chữ đầu (chờ tối đa 1,5 s) để không chậm TTFT
- Thứ tự lùi: `sa bàn → ảnh tư liệu → tranh AI → không minh họa`. Đạo diễn chọn sa bàn (trận/giai đoạn), ảnh hoặc viết đề bài vẽ trong CÙNG 1 lượt gọi AI; trong JSON, `saBan` đứng trước `reason`; server kiểm lại mã, ký HMAC đề bài vẽ. Gọi thêm khóa khi quá 1,5 s hoặc lỗi (có từ Phase 3)
- Ảnh tư liệu: chỉ Wikimedia Commons, kho đã duyệt; CSP `img-src 'self' data: blob:` + Wikimedia
- Sa bàn (Phase 8): 4 trận / 21 giai đoạn soạn sẵn, SVG tự vẽ, không dùng AI lúc hiện; nền dựng từ dữ liệu địa lý mở (`d3-contour` chỉ là devDependency); nét đứt là ước đoán, mỗi giai đoạn ghi nguồn; nhân vật chỉ xem trận có năm ≤ `PRESENT_YEAR`; mã trận và giai đoạn không đổi vì lịch sử lưu `{kind:"sa-ban", battle, stage}`; test đối chiếu tài liệu với dữ liệu
- Lượt cũ có video: chỉ hiện thẻ link mở YouTube đúng mốc, không iframe, không request tới YouTube
- Tranh AI (Phase 5): chỉ vẽ khi kho không có ảnh và câu đáng vẽ; tối đa +2 lần gọi AI (FLUX vẽ + Gemini Vision kiểm 5 lỗi cấm); giữ 30 ngày, trần 100 MB / 300 tranh (LRU); phục vụ qua `/api/paintings/[id]`, `localStorage` chỉ lưu `{id, caption}`; luôn có nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử"
- Giao diện (Phase 6): intro chỉ phát lần đầu mỗi phiên (nội dung thay ở Phase 9); nền trống nạp sau `load` + idle, xoay bằng CSS; `prefers-reduced-motion`: không intro, nền đứng yên, đổi trang tức thì. Bong bóng chat + `IllustrationPanel` dùng `memo`, vùng lời thoại `contain: strict`, ô nhập `field-sizing: content` (dự phòng đo `scrollHeight`); `compress: true`
- Phase 7: bước 18+ kèm thông báo dữ liệu (cookie `dvhk_18`, phiên `dvhk_sid`; API trả 403 `CONSENT_REQUIRED`); giới hạn tần suất theo phiên + IP (chat 6/phút, đạo diễn 8/phút, tranh 3/10 phút; mỗi IP cao hơn); trạng thái chờ/lỗi cho mất mạng, máy chủ khởi động lại (hỏi `/api/health` mỗi 3 s), tranh cũ đã mất; Bug #13 có lưới an toàn xưng hô Nguyễn Trãi trong `text.ts`; Bug #11 sửa luật chấm trong `eval/rules.ts`
- Rồng lửa (Phase 9): WebGL2 thuần, không thêm thư viện, vẽ trong Worker (OffscreenCanvas), dự phòng luồng chính; rồng ghép từ chính logo. Intro ≤ 5 s; màn chính vào chat ≤ 1,2 s: lửa phủ kín rồi mới đổi route, chat dựng xong mới cháy lộ ra; chiều về giữ chuyển cảnh cũ. Không GPU, không WebGL2 hoặc nạp muộn: mờ dần; giảm chuyển động: không nạp rồng
- Chân dung (Phase 9): 4 ảnh sơn mài tĩnh, vẽ một lần ở máy bằng FLUX.2-klein-4B; luôn ghi "Chân dung là tranh minh họa, không phải chân dung thật". Hình trong `public/nhan-dien`, `rong`, `chan-dung` cache 7 ngày: đổi hình thì đổi tên file; tổng 492 KB, trần 500 KB
- Chữ giao diện viết lại bằng humanizer; không dùng ký tự trang trí làm icon, không kính mờ, không chữ in hoa giãn chữ, không chuỗi nối bằng dấu chấm giữa

## Mock tạm / Nợ kỹ thuật / Điểm lệch PLAN.md
- Phase 8 còn: AC10 (chạy trọn `docs/kich-ban-demo.md` 2 lần liên tiếp trên Render, gửi bản quay); bộ tranh và AC vẽ tranh Phase 5 chưa được QA kiểm. QA cũng chưa kiểm AC7, chữ đầu so với Phase 7, lịch sử cũ qua Console; Coder tự kiểm đạt (`docs/phase8/ket-qua-ac.md`)
- Phase 9 còn: chưa thử điện thoại thật, Safari, Firefox; QA chưa kiểm AC4, AC6, chữ đầu, báo cáo không có bằng chứng thấy rồng bay (Coder đo: `docs/phase9/ket-qua-ac.md`); giáp, khăn thế kỷ X và XIII là phỏng dựng, chưa có người rành sử xem; mặt trống phục hồi sau khi rồng bay đi còn vài vệt nhòe
- Tranh AI 07/12: bộ tranh 3 lần thì 2 lần CHƯA ĐẠT, mỗi lần 1 tranh phạm điều cấm lọt bước kiểm (cờ chữ Hán; mái nhà lẫn nước khác); Phase 7 chạy cùng ngày 0/3; chưa rõ ngẫu nhiên hay do prompt đạo diễn dài hơn
- `npm run eval`: câu cốt lõi trượt lần đầu được hỏi lại 2 lần, đạt cả hai mới tính đạt (chủ dự án duyệt 07/12/2026)
- Render không tự deploy dù `autoDeployTrigger: commit` (chưa rõ nguyên nhân); hai biến `YOUTUBE_API_KEYS`, `VIDEO_BRIEF_SECRET` trên Render không còn dùng
- Sa bàn 1427 ở điện thoại: giai đoạn 3 một tên quân che một phần mũi tên ngắn, giai đoạn 5 ẩn tên lũy quân Minh; trận này không có ảnh thay khi tải lỗi
- Bước kiểm tranh Gemini Vision có thể quá giờ (1/3 lượt thử trên public): app bỏ tranh, không báo lỗi; hỏi lại thì ra
- Render Free: ngủ sau 15 phút, dậy ~19–20 s (đo 06/12: 19,4 s); khởi động lại mất `data/` nên mất tranh đã vẽ; key pool, cooldown Cloudflare và giới hạn tần suất chỉ nằm trong bộ nhớ tiến trình
- Biên bản QA lượt kiểm trên URL public và số Lighthouse public (AC10 Phase 7) không lưu trong repo
- Cloudflare Workers AI miễn phí 10.000 Neurons/ngày/tài khoản (~74 tranh), xoay nhiều tài khoản bằng dấu phẩy; FLUX đôi khi thêm chữ ký/triện giả hoặc nhầm bối cảnh, bị kiểm tranh loại về "không minh họa"
- `gemini-3.1-flash-lite` hay 503/chậm
- Phase 6 còn: tiêu đề tab trang 404 đổi về "Đại Việt Họa Ký" sau khi chạy JS; CPU chậm 4 lần thì lúc chuyển trang chủ sang chat có nhịp dừng ~300 ms
- Số đo Phase 9 (08/12): `npm test` 157/157; Lighthouse mobile trang chủ 91 / chat 91–92, Accessibility 100, CLS 0 (QA 81 / 81, sát ngưỡng 80); vào chat 0,85–1,07 s; chữ đầu Phase 8 1,18 s, Phase 9 0,94 s (3 vòng, Gemini chập chờn)
- Số đo Phase 8 (07/12): `npm test` 157/157; nhập vai 61/61; đạo diễn sa bàn 43/43, ảnh 32/32, quyết định vẽ 16/16; Lighthouse mobile chat 92 / 100 (QA 86 / 100); chữ đầu Phase 7 0,71 s, Phase 8 0,77 s (chênh 0,05 s)
- Số đo Phase 7: `npm run eval` 4 nhân vật đạt; ảnh 32/32, tranh QĐ 16/16 + giám khảo 10/10 + 0 vi phạm; public: `/api/health` khi thức 0,27 s, chữ đầu ~2 s
- Số đo Phase 6: Lighthouse mobile trung vị trang chủ 92 / chat 91, Accessibility 100, CLS 0 (QA đo 89/87); `do:chu-dau` TẮT 3,50 s / BẬT 1,22 s
- Mốc Phase 5 (ngưỡng hồi quy): `npm run eval` 61/61; `eval:director` ảnh 32/32, tranh QĐ 16/16, Vision 9/10, 0 vi phạm điều cấm
