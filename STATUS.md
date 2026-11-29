# STATUS.md — Đại Việt Họa Ký

## Trạng thái các Phase
- Phase 1 (khung web, chọn nhân vật, chat stream): **Đã xong** (QA: PASS AC)
- Phase 2 (đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử): **Đã xong** (QA: PASS AC lần 7)
- Phase 3 (AI Đạo diễn + minh họa ảnh tư liệu có ghi nguồn): **Đã xong** (QA: PASS AC lần test đầu)
- Phase 4 (video: công tắc, tìm và cắt lúc hỏi, phát đúng đoạn): **Đã xong** (QA: PASS AC lần 2, sau khi sửa Bug #1–#5)
- Phase 4.5 (chuyển AI sang FreeLLMAPI) · Phase 5 (tranh AI dự phòng) · Phase 6 (motion & humanize) · Phase 7 (ổn định, giới hạn tần suất, 18+, URL public): Chưa làm

## Stack & Lệnh chạy
- Next.js 16 (App Router, Route Handler) + React 19 + TypeScript, Node.js >= 20.9; Tailwind CSS 4; font Noto Serif + Cormorant Garamond qua `next/font`
- AI: Gemini trực tiếp qua `@google/genai` (tới hết Phase 4). Chat `gemini-3.5-flash-lite`; đạo diễn chính `gemini-3.1-flash-lite`, dự phòng `gemini-3.5-flash-lite`; cắt video `gemini-3.1-flash-lite`; kiểm định video và giám khảo eval video `gemini-3.5-flash-lite`
- `npm install` → chép `.env.example` thành `.env`, điền `GEMINI_API_KEYS` → `npm run dev`, hoặc `npm run build` + `npm start` → http://localhost:3000
- `npm test` (Vitest, 14 file / 149 test) · `npm run typecheck`
- `npm run eval`: nhập vai 61 câu → `eval/ket-qua.md`
- `npm run eval:director`: bộ ảnh 32 câu (tắt video) → `eval/dao-dien/ket-qua.md`; bộ video 24 câu → `eval/dao-dien/ket-qua-video.md`. Lọc `DIRECTOR_EVAL_ONLY` / `DIRECTOR_EVAL_CASES`, bỏ phần video `DIRECTOR_EVAL_SKIP_VIDEO=1`
- `npm run video:index`: dựng chỉ mục video. Đang dùng `VIDEO_INDEX_MODE=rss` (không khóa); `update`/`full` cần `YOUTUBE_API_KEYS`; `seed` + `VIDEO_INDEX_SEED` để thử
- `npm run do:chu-dau` (`DO_CHU_DAU_CHE_DO=video` để so bật/tắt video) trên server đang chạy → `eval/do-chu-dau(-video).md`
- `.env` (chỉ server, KHÔNG commit): `GEMINI_API_KEYS` bắt buộc; tùy chọn model/đạo diễn như Phase 3; video: `VIDEO_MODEL`, `VIDEO_VERIFY_MODEL`, `VIDEO_FALLBACK_MODEL`, `VIDEO_ENABLED`, `VIDEO_INDEX_PATH`, `VIDEO_CACHE_PATH`, `VIDEO_BRIEF_SECRET` (khóa ký đề bài; không đặt thì suy từ `GEMINI_API_KEYS`)

## Bản đồ file/thư mục chính (toàn dự án)
- `src/app/page.tsx` (chọn nhân vật) · `src/app/tro-chuyen/[characterId]/page.tsx` (màn chat)
- `src/app/api/chat/route.ts` (NDJSON) · `api/director/route.ts` (`{shot, reason, video?}` + ký đề bài) · `api/video/route.ts` (kiểm chữ ký → tìm và cắt, 400 khi ký sai)
- `src/components/`: `ChatScreen.tsx` (chat, lịch sử, gọi đạo diễn và tìm video, video tới muộn), `IllustrationPanel.tsx`, `VideoIllustration.tsx` (trình phát theo đoạn, thẻ dự phòng), `VideoToggle.tsx`, `MediaViewer.tsx`, `MediaCredit.tsx`, `AiNotice.tsx`
- `src/lib/`: `characters.ts`, `chatProtocol.ts`, `directorProtocol.ts`, `videoProtocol.ts` (đề bài video, hạn 50 s), `text.ts`
- `src/lib/media/`: `catalog.ts` (kho ảnh 19 chủ đề), `urls.ts`, `types.ts` (`MediaRef = ảnh | VideoClip`), `video.ts`, `videoText.ts` (tìm kiếm tiếng Việt, trọng tâm, kiểm dấu), `video-sources.json` (11 kênh chính chủ + channelId)
- `src/lib/server/`: `keyPool.ts`, `chatStream.ts`, `director.ts`, `personas/`; `video/`: `pipeline.ts`, `videoAi.ts`, `videoIndex.ts`, `indexBuilder.ts`, `videoCache.ts`, `briefSign.ts`
- `src/lib/client/`: `chatClient.ts`, `chatStorage.ts`, `directorClient.ts`, `videoClient.ts`, `videoSetting.ts`, `youtubeApi.ts`
- `data/` (gitignore): `video-index.json`, `video-cuts.json` · `eval/`, `eval/dao-dien/` · `scripts/` · `tests/`

## Thư viện & Quyết định kỹ thuật quan trọng (cộng dồn)
- Khóa API chỉ ở `src/lib/server/*`; lỗi minh họa không bao giờ làm hỏng lời thoại
- Đạo diễn (Phase 3): gửi song song có trễ 1,5 s, tối đa 3 lần, cả lượt 9 s; mỗi model một key pool. Log tách "1 lần gọi + N lần gọi thêm"
- Ảnh: chỉ Wikimedia Commons, kho đã duyệt, AI chỉ chọn mã chủ đề; CSP `img-src` có thêm `i.ytimg.com`
- Video (Phase 4) tìm và cắt lúc hỏi, không có kho clip: công tắc mặc định tắt (`dvhk:video:v1`); đạo diễn viết đề bài (query, focus, years, avoid, topicId) trong CÙNG lượt gọi, server ký HMAC; trình duyệt gọi đạo diễn sau chữ đầu (tối đa chờ 1,5 s)
- `/api/video`: bộ nhớ đệm → BM25 tiếng Việt (bỏ dấu, cặp âm tiết, tên gọi khác) lấy 5 ứng viên → oEmbed (gỡ thì bỏ) → tối đa 2 video, mỗi video 1 lần AI cắt (fps 0.5, 15–90 s) + 1 lần AI kiểm định đoạn cắt (đúng chủ đề, trọng tâm, thời kỳ) → luật cứng (nhắc trọng tâm, không nhắc từ cần tránh / năm đời sau, chú thích đủ dấu, mất dấu thì thay hoặc bỏ). Hạn: video hiện chậm nhất 50 s từ lúc hỏi (server ≤ 45 s)
- Bộ nhớ đệm đoạn cắt: khóa theo chủ đề, có video giữ 30 ngày, "không có" giữ 12 giờ; đổi luật thì tăng `CACHE_RULES_VERSION` (đang 4)
- Chỉ mục: 11 kênh chính chủ, không dùng search.list; dữ liệu quá 30 ngày làm mới (RSS/oEmbed hoặc videos.list) hoặc xóa. Lần dựng cuối (29/11): 67 video, quota 0 đơn vị (RSS)
- Phát: IFrame API tải khi bấm phát, `youtube-nocookie.com` (CSP `frame-src` chỉ host này), start/end + canh mốc cuối, ẩn trình phát tới khi chạy được; lỗi / chặn nhúng → ảnh + dòng ngắn + link gốc; video không cho nhúng → thẻ mở YouTube đúng mốc. Đổi minh họa thì xóa trạng thái phát
- Video tới muộn (đã hỏi câu mới) gắn vào lượt cũ, không chiếm vùng minh họa; lịch sử lưu cả video
- Eval video: giám khảo độc lập theo mô tả đúng, bỏ phiếu đa số (tối đa 3), phiếu chia được đánh dấu, phiếu hòa / link "không rõ" tính lỗi hạ tầng

## Mock tạm / Nợ kỹ thuật / Điểm lệch PLAN.md
- Chỉ mục dựng bằng RSS (Manager chốt, không khóa YouTube): RSS chỉ có 15 video mới nhất mỗi kênh → chỉ mục nhỏ (67 video, gồm 8 video mồi), phải chạy `video:index` định kỳ để dày lên; nhiều chủ đề chưa có video (vd Diên Hồng, Phượng Hoàng Trung Đô) → lùi về ảnh. Eval video dao động 79–92% giữa các lần chạy
- `channelId` 11 kênh tra tay một lần trên trình duyệt (`video-sources.json`)
- Nhãn loại video do AI gán có thể khác giữa các lần cắt (luôn là nhãn "không phải tư liệu gốc" khi dựng lại / hoạt hình)
- Video có bật kiếm tiền vẫn có thể có quảng cáo; request trong khung YouTube nằm ngoài CSP của app
- Chưa giới hạn tần suất cho chat, đạo diễn, `/api/video` (Phase 7); chưa có bước 18+ và thông báo dữ liệu (Phase 7)
- Kho ảnh 19 chủ đề; chưa có ảnh cho Hịch tướng sĩ, Vân Đồn, Diên Hồng, Chi Lăng (chờ tranh AI Phase 5)
- `gemini-3.1-flash-lite` hay 503 / chậm; Gemini thỉnh thoảng ngắt luồng chat khi quá tải (INTERRUPTED)
- Khóa #6, #7 trong `.env` bị Google trả 403; key pool chỉ nằm trong bộ nhớ tiến trình
- Bug #11 [NGOÀI AC], hoãn: kiểm tra cứng eval đánh trượt lời đáp đúng nhưng không có từ xưng hô
- Bug #13 [NGOÀI AC], hoãn (Phase 7): Nguyễn Trãi đôi khi tự xưng "ta" hoặc dính chữ khi lọc chữ Hán
- Giám khảo LLM có lúc dễ dãi / nhiễu → vẫn đọc bảng kết quả; ca chỉ đạt 2/3 phiếu cần người đọc lại
- Số đo chữ đầu Phase 4 (QA lần 2): tắt 1,03 s / bật 1,09 s (chênh +0,06 s)
