# PLAN.md — Đại Việt Họa Ký

## 1. Mục tiêu & Phạm vi

**Bài toán cốt lõi:** Làm một web nhập vai cổ phong để người dùng trò chuyện trực tiếp với danh nhân Việt Nam. Song song với lời thoại, "AI Đạo diễn" chọn và hiện minh họa khớp với điều nhân vật đang kể: ảnh/video tư liệu từ nguồn hợp lệ, hoặc tranh do AI vẽ khi không có tư liệu phù hợp.

**Đối tượng:** người dùng từ 18 tuổi trở lên.

**In-scope (MVP):**
- 4 nhân vật: Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi, Quang Trung (Nguyễn Huệ). Mỗi người có giọng văn, cách xưng hô và hiểu biết đúng thời đại của mình.
- Chat bằng chữ, lời thoại hiện chạy dần. Lịch sử hội thoại giữ trong trình duyệt, tách riêng theo từng nhân vật.
- AI Đạo diễn: mỗi lượt trả lời tự quyết định không minh họa, minh họa bằng ảnh, bằng video (chỉ khi người dùng bật video) hoặc bằng tranh AI vẽ dự phòng. Thứ tự lùi: video → ảnh tư liệu → tranh AI → không minh họa.
- Video được tìm và cắt đoạn ngay lúc người dùng hỏi, từ chỉ mục video của các kênh chính chủ; AI xem video để cắt đoạn và kiểm định trước khi hiện.
- Mọi ảnh/video tư liệu đều hiện nguồn và link gốc.
- Giao diện cổ phong có chất riêng, không mang dáng "web do AI làm"; có chuyển động, hiệu ứng và chuyển trang mượt.

**Out-of-scope:** đăng nhập/tài khoản, lưu lịch sử phía server · giọng nói (TTS/STT) · AI sinh video (kể cả làm dự phòng) · tải về, cào hoặc lưu trữ lại media lấy từ web · nhân vật ngoài 4 người, hội thoại nhiều nhân vật cùng lúc · app mobile native · trang quản trị nội dung · thanh toán · đa ngôn ngữ · proxy gộp khóa (FreeLLMAPI) — đã thử và bỏ.

## 2. Ràng buộc cấp cao

- **Nền tảng:** Web app, ưu tiên desktop, trên mobile vẫn phải dùng được. Ngôn ngữ: tiếng Việt.
- **Thời gian thực:** Minh họa chạy song song, không được làm chậm hay chặn lời thoại. Minh họa trễ hoặc lỗi thì chat vẫn chạy bình thường. Video tới muộn thì gắn vào đúng lượt của nó, không chiếm chỗ của lượt mới hơn.
- **Bản quyền media:** Ảnh chỉ nhúng từ Wikimedia Commons. Video chỉ lấy từ danh sách kênh chính chủ, nhúng bằng trình nhúng chính thức của YouTube (chế độ hạn chế cookie), phát theo đoạn có mốc bắt đầu và kết thúc. Video không cho nhúng chỉ hiện thẻ mở YouTube đúng mốc. Không tải về, không cào, không host lại. Dữ liệu chỉ mục video giữ tối đa 30 ngày theo điều khoản YouTube API. Video mặc định tắt.
- **Tranh AI:** Chỉ dùng khi không tìm được tư liệu phù hợp. Luôn gắn nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử". Nguồn vẽ (chốt ở Phase 5): Cloudflare Workers AI, model FLUX-1-schnell, gói miễn phí (khoảng 74 tranh/ngày mỗi tài khoản); Gemini Vision kiểm tranh trước khi hiện.
- **Độ chính xác lịch sử:** Nhân vật không bịa sự kiện hay trích dẫn. Minh họa phải đúng chủ đề, đúng thời kỳ và đúng trọng tâm câu hỏi; thà không có còn hơn sai. Câu hỏi về thời sau hoặc chủ đề nhạy cảm được xử lý khéo trong vai, không vỡ vai, không phát ngôn về chính trị đương đại.
- **Nhận diện thị giác:** Không mang dáng "web do AI làm". Tránh gradient tím–xanh, font mặc định (vd: Inter, font hệ thống), emoji làm icon, thẻ kính mờ, bố cục "hero + N thẻ" đại trà, dòng chữ nhỏ in hoa giãn chữ đặt trên tiêu đề, câu chữ sáo rỗng. Dùng chất liệu cổ phong Việt (vd: nền giấy dó/lụa, nét mực, ấn son, hoa văn Đông Sơn) và font hiển thị tiếng Việt có dấu chuẩn. Mọi chữ hiện ra (kể cả chú thích do AI viết) phải đủ dấu tiếng Việt và đọc như người thật viết.
- **Chuyển động:** Dùng Framer Motion (nay là Motion) cho animation và chuyển trang. Hiệu ứng không được làm chậm lời thoại, phải tôn trọng cài đặt giảm chuyển động của hệ điều hành và chạy mượt trên điện thoại tầm trung.
- **AI & khóa API:** Dùng gói miễn phí của Gemini, gọi thẳng, xoay vòng 7 khóa thuộc các project khác nhau (key pool) cho chat, AI Đạo diễn, phần xem video và eval. Chủ dự án chấp nhận rủi ro: cách này trái điều khoản Google về hạn mức, khóa có thể bị chặn bất cứ lúc nào. Ở gói miễn phí, Google được dùng nội dung chat để cải tiến sản phẩm, nên web phải báo rõ điều này và nhắc người dùng không nhập thông tin cá nhân. Ngoài Gemini có: khóa Cloudflare Workers AI để vẽ tranh dự phòng, và khóa YouTube Data API để dựng chỉ mục video (hiện dùng RSS nên chưa cần).
- **Độ tuổi:** Điều khoản Gemini API cấm dùng cho sản phẩm hướng tới, hoặc dễ có người dưới 18 tuổi truy cập. Web phải có bước xác nhận 18+ trước khi vào trò chuyện.
- **Vận hành:** Khóa chỉ nằm phía server. Giới hạn tần suất theo phiên cho chat, AI Đạo diễn và tìm video. Triển khai: app chạy trên Render (web service gói miễn phí, URL dạng onrender.com); trang github.io chỉ làm cổng vào chuyển hướng tới app, vì GitHub Pages không chạy được server. Gói miễn phí của Render ngủ sau 15 phút không có truy cập và mất file ghi trên đĩa khi khởi động lại, nên app phải tự dựng lại hoặc đóng gói sẵn chỉ mục video, và chịu được việc mất bộ nhớ đệm video và tranh. Chạy được trên một URL public để demo.
- **Stack (chi tiết trong `STATUS.md`):** Next.js + React + TypeScript; AI là Gemini gọi thẳng qua SDK chính thức, có key pool nhiều khóa; vẽ tranh qua Cloudflare Workers AI. Giữ cố định.

## 3. Bản đồ các Phase

| Phase | Nội dung | Demo khi xong | Phụ thuộc | Ước lượng |
|---|---|---|---|---|
| 1 (xong) | Khung web, màn chọn nhân vật, chat lời thoại chạy dần với Trần Hưng Đạo, giao diện cổ phong cơ bản | Chọn Trần Hưng Đạo, hỏi đáp, chữ hiện chạy dần | — | — |
| 2 (xong) | Đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử nhập vai | Chat với cả 4 người; bộ kiểm thử ra bảng kết quả | 1 | — |
| 3 (xong) | AI Đạo diễn và minh họa **ảnh** từ kho đã duyệt, có ghi nguồn | Hỏi về trận Bạch Đằng 1288 → ảnh đúng chủ đề hiện bên cạnh lời thoại | 1 | — |
| 4 (xong) | Minh họa **video**: công tắc bật/tắt; tìm trong chỉ mục kênh chính chủ (hiện dựng bằng RSS, 67 video), AI cắt đoạn và kiểm định lúc hỏi; phát đúng đoạn; lùi về ảnh khi không có video đạt | Bật video → nhân vật kể chuyện, ảnh hiện trước, clip đúng đoạn tới sau | 3 | — |
| 5 (xong) | **Tranh AI vẽ dự phòng** khi không có tư liệu phù hợp, gắn nhãn rõ ràng (Cloudflare FLUX + Gemini Vision kiểm tranh) | Câu hỏi không có ảnh hay video tư liệu → hiện tranh cổ phong do AI vẽ, có nhãn | 4 | — |
| 6 (xong) | **Motion & humanize**: intro chữ "Đại Việt Họa Ký", nền mặt trống đồng Đông Sơn quay (tự vẽ vector), hero lộng lẫy, chuyển trang, hiệu ứng khi minh họa xuất hiện, micro-interaction. Rà toàn bộ giao diện và chữ để bỏ dấu hiệu "AI làm". Hoàn thiện responsive | Chuyển cảnh mượt, minh họa hiện có hiệu ứng; bật giảm chuyển động thì hiệu ứng tắt mà app vẫn dùng đủ | 5 | — |
| 7 | Ổn định & triển khai: trạng thái chờ và lỗi cho mọi luồng, giới hạn tần suất (chat, đạo diễn, tìm video), bước xác nhận 18+, thông báo về dữ liệu chat, sửa Bug #13, dựng lại chỉ mục video đầy đủ bằng khóa YouTube Data API (thay RSS) và eval video đạt ≥ 80% ổn định qua 3 lần chạy liên tiếp, sửa Bug #11, kiểm ô nhập trên Firefox thật, triển khai public trên Render + cổng vào github.io, kịch bản demo | Chạy trọn kịch bản demo với cả 4 nhân vật trên URL public | 6 | 3–4 ngày |
