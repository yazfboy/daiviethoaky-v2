# STATUS.md — Đại Việt Họa Ký

## Trạng thái các Phase
- Phase 1 (khung web, chọn nhân vật, chat stream): **Đã xong** (QA: PASS AC)
- Phase 2 (đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử): **Đã xong** (QA: PASS AC lần 7)
- Phase 3 (AI Đạo diễn + minh họa ảnh tư liệu có ghi nguồn): **Đã xong** (QA: PASS AC lần test đầu)
- Phase 4 (video: công tắc, tìm và cắt lúc hỏi, phát đúng đoạn): **Đã xong** (QA: PASS AC lần 2, sau khi sửa Bug #1–#5)
- Phase 4.5 (chuyển AI sang FreeLLMAPI): **Đã hủy** (code lưu ở nhánh `phase-4.5-huy`, không dùng lại; giữ Gemini trực tiếp qua key pool)
- Phase 5 (tranh AI dự phòng): **Đã xong** (QA: PASS AC lần 3, sau khi sửa Bug #1–#2)
- Phase 6 (motion & humanize) · Phase 7 (ổn định, giới hạn tần suất, 18+, chỉ mục YouTube đầy đủ, URL public): Chưa làm

## Stack & Lệnh chạy
- Next.js 16 (App Router, Route Handler) + React 19 + TypeScript, Node.js >= 20.9; Tailwind CSS 4; font Noto Serif + Cormorant Garamond qua `next/font`
- AI: Gemini trực tiếp qua `@google/genai` (key pool) + Cloudflare Workers AI REST (`@cf/black-forest-labs/flux-1-schnell`, `steps: 3`) cho vẽ tranh dự phòng. Chat `gemini-3.5-flash-lite`; đạo diễn `gemini-3.1-flash-lite` (dự phòng `gemini-3.5-flash-lite`); cắt video `gemini-3.1-flash-lite`; kiểm định video, kiểm tranh Vision và giám khảo eval `gemini-3.5-flash-lite`
- `npm install` → chép `.env.example` thành `.env`, điền `GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` → `npm run dev` hoặc `npm run build` + `npm start` → http://localhost:3000
- `npm test` (Vitest, 15 file / 162 test) · `npm run typecheck`
- `npm run eval` (nhập vai 61 câu → `eval/ket-qua.md`) · `npm run eval:director` (chạy tuần tự: ảnh 32 câu → `ket-qua.md`, video 24 câu → `ket-qua-video.md`, tranh AI 16 câu → `ket-qua-tranh.md`; lọc `DIRECTOR_EVAL_ONLY`/`DIRECTOR_EVAL_CASES`, bỏ qua `DIRECTOR_EVAL_SKIP_VIDEO=1`/`DIRECTOR_EVAL_SKIP_PAINTING=1`)
- `npm run video:index` (`VIDEO_INDEX_MODE=rss`, 67 video) · `npm run do:chu-dau` (`DO_CHU_DAU_CHE_DO=anh|video|tranh`, hỗ trợ `BASE_URL_OFF`) → `eval/do-chu-dau(-video|-tranh).md`
- `.env` (chỉ server, KHÔNG commit): `GEMINI_API_KEYS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (hỗ trợ nhiều cặp cách dấu phẩy); tùy chọn `PAINTING_ENABLED`, `PAINTING_MODEL`, `PAINTING_VERIFY_MODEL`, `PAINTING_STEPS`, `PAINTING_STORE_DIR`, `VIDEO_*`, `DIRECTOR_*`

## Bản đồ file/thư mục chính (toàn dự án)
- `src/app/page.tsx` · `src/app/tro-chuyen/[characterId]/page.tsx`
- `src/app/api/`: `chat/route.ts` (NDJSON), `director/route.ts` (`{shot, reason, video?, painting?}` + ký HMAC), `video/route.ts`, `painting/route.ts`, `paintings/[id]/route.ts` (phục vụ ảnh từ server)
- `src/components/`: `ChatScreen.tsx`, `IllustrationPanel.tsx`, `VideoIllustration.tsx`, `VideoToggle.tsx`, `MediaViewer.tsx`, `MediaCredit.tsx` (`MediaCredit`, `PaintingCredit`), `AiNotice.tsx`
- `src/lib/`: `characters.ts`, `chatProtocol.ts`, `directorProtocol.ts`, `videoProtocol.ts` (hạn 50 s), `paintingProtocol.ts` (hạn 30 s), `text.ts`
- `src/lib/media/`: `catalog.ts` (19 chủ đề / 33 ảnh), `urls.ts`, `types.ts` (`MediaRef = image | VideoClip | PaintingRef`), `painting.ts`, `video.ts`, `videoText.ts`, `video-sources.json` (11 kênh)
- `src/lib/server/`: `keyPool.ts`, `chatStream.ts`, `director.ts`, `personas/`; `video/`: `pipeline.ts`, `videoAi.ts`, `videoIndex.ts`, `indexBuilder.ts`, `videoCache.ts`, `briefSign.ts`; `painting/`: `pipeline.ts`, `paintingAi.ts`, `paintingStore.ts`, `eraStyle.ts`, `briefSign.ts`
- `src/lib/client/`: `chatClient.ts`, `chatStorage.ts`, `directorClient.ts`, `videoClient.ts`, `paintingClient.ts`, `videoSetting.ts`, `youtubeApi.ts`
- `data/` (gitignore): `video-index.json`, `video-cuts.json`, `paintings/` (`<id>.jpg`, `index.json`) · `eval/`, `eval/dao-dien/` · `scripts/` · `tests/`

## Thư viện & Quyết định kỹ thuật quan trọng (cộng dồn)
- Khóa API chỉ ở `src/lib/server/*`; lỗi minh họa không bao giờ làm hỏng lời thoại. Trình duyệt gọi đạo diễn sau chữ đầu (tối đa chờ 1,5 s) để không chậm TTFT
- Thứ tự lùi: `video → ảnh tư liệu → tranh AI → không minh họa`. Đạo diễn viết đề bài video và đề bài vẽ (chỉ khi `topic === "none"`) trong CÙNG 1 lượt gọi AI, server ký HMAC
- Ảnh tư liệu: chỉ Wikimedia Commons, kho đã duyệt; CSP `img-src 'self' data: blob:` + Wikimedia + `i.ytimg.com`
- Video (Phase 4): BM25 + oEmbed + tối đa 2 video (cắt fps 0.5, kiểm định + luật cứng), cache `video-cuts.json` (30 ngày / 12 giờ, `CACHE_RULES_VERSION = 4`), IFrame `youtube-nocookie.com`; video tới muộn gắn vào lượt cũ
- Tranh AI dự phòng (Phase 5): chỉ vẽ khi kho không có ảnh và câu hỏi đáng vẽ; tổng cộng tối đa +2 lần gọi AI (1 vẽ Cloudflare FLUX dùng prompt thuần tích cực theo triều đại + 1 Gemini Vision kiểm 5 lỗi cấm AC3). Tranh đạt giữ 30 ngày, kết quả loại giữ 60 s (`PAINTING_RULES_VERSION = 3`), trần `100 MB` / `300 tranh` dọn theo LRU; phục vụ qua `/api/paintings/[id]`, `localStorage` chỉ lưu `{id, caption}` (~150 B/lượt). Luôn hiện nhãn `"Tranh minh họa do AI vẽ — không phải tư liệu lịch sử"` ở cả khung nhỏ (kể cả 375 px) lẫn `MediaViewer`. Khi bật video: tranh hiện trước, video tới sau thì thay vào

## Mock tạm / Nợ kỹ thuật / Điểm lệch PLAN.md
- Chỉ mục video dựng bằng RSS (67 video, gồm 8 video mồi); nhiều chủ đề chưa có video (vd Diên Hồng, Phượng Hoàng Trung Đô) → lùi về ảnh/tranh AI; chờ dựng chỉ mục đầy đủ bằng YouTube Data API ở Phase 7
- Cloudflare Workers AI gói miễn phí giới hạn 10.000 Neurons/ngày/tài khoản (~74 tranh 3-step/ngày, reset 00:00 UTC); `paintingAi.ts` hỗ trợ xoay vòng nhiều tài khoản qua dấu phẩy trong `.env`
- FLUX thỉnh thoảng tự thêm chữ ký/triện giả nhỏ ở góc hoặc nhầm bối cảnh Đông Á → bị bộ kiểm tranh Gemini Vision chủ động loại về "không minh họa" (không vẽ lại để giữ trần +2 lần gọi AI)
- Chưa giới hạn tần suất cho chat, đạo diễn, `/api/video`, `/api/painting` (Phase 7); chưa có bước 18+ và thông báo dữ liệu (Phase 7)
- `gemini-3.1-flash-lite` hay 503/chậm; key pool & cooldown Cloudflare chỉ nằm trong bộ nhớ tiến trình; video có bật kiếm tiền vẫn có thể hiện quảng cáo của YouTube
- Bug #11 [NGOÀI AC] và Bug #13 [NGOÀI AC] (Nguyễn Trãi đôi khi tự xưng "ta" hoặc dính chữ khi lọc chữ Hán) hoãn xử lý ở Phase 7
- Số đo Phase 5 (QA lần 3): `npm run eval` 61/61 (100%); `eval:director` ảnh 32/32 (100%), video 20/24 (83%), tranh AI QĐ 16/16 (100%), Vision 9/10 (90%), 0 vi phạm điều cấm; `do:chu-dau` (tranh) TẮT 0,76 s / BẬT 0,74 s (chênh -0,02 s)
