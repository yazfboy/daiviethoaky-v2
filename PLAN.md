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

**Out-of-scope:** đăng nhập/tài khoản, lưu lịch sử phía server · giọng nói (TTS/STT) · AI sinh video (kể cả làm dự phòng) · tải về, cào hoặc lưu trữ lại media lấy từ web · nhân vật ngoài 4 người, hội thoại nhiều nhân vật cùng lúc · app mobile native · trang quản trị nội dung · thanh toán · đa ngôn ngữ.

## 2. Ràng buộc cấp cao

- **Nền tảng:** Web app, ưu tiên desktop, trên mobile vẫn phải dùng được. Ngôn ngữ: tiếng Việt.
- **Thời gian thực:** Minh họa chạy song song, không được làm chậm hay chặn lời thoại. Minh họa trễ hoặc lỗi thì chat vẫn chạy bình thường. Video tới muộn thì gắn vào đúng lượt của nó, không chiếm chỗ của lượt mới hơn.
- **Bản quyền media:** Ảnh chỉ nhúng từ Wikimedia Commons. Video chỉ lấy từ danh sách kênh chính chủ, nhúng bằng trình nhúng chính thức của YouTube (chế độ hạn chế cookie), phát theo đoạn có mốc bắt đầu và kết thúc. Video không cho nhúng chỉ hiện thẻ mở YouTube đúng mốc. Không tải về, không cào, không host lại. Dữ liệu chỉ mục video giữ tối đa 30 ngày theo điều khoản YouTube API. Video mặc định tắt.
- **Tranh AI:** Chỉ dùng khi không tìm được tư liệu phù hợp. Luôn gắn nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử". Nguồn vẽ là model tạo ảnh qua FreeLLMAPI nếu có; nếu không có thì chốt nguồn khác trước Phase 5.
- **Độ chính xác lịch sử:** Nhân vật không bịa sự kiện hay trích dẫn. Minh họa phải đúng chủ đề, đúng thời kỳ và đúng trọng tâm câu hỏi; thà không có còn hơn sai. Câu hỏi về thời sau hoặc chủ đề nhạy cảm được xử lý khéo trong vai, không vỡ vai, không phát ngôn về chính trị đương đại.
- **Nhận diện thị giác:** Không mang dáng "web do AI làm". Tránh gradient tím–xanh, font mặc định (vd: Inter, font hệ thống), emoji làm icon, thẻ kính mờ, bố cục "hero + N thẻ" đại trà, dòng chữ nhỏ in hoa giãn chữ đặt trên tiêu đề, câu chữ sáo rỗng. Dùng chất liệu cổ phong Việt (vd: nền giấy dó/lụa, nét mực, ấn son, hoa văn Đông Sơn) và font hiển thị tiếng Việt có dấu chuẩn. Mọi chữ hiện ra (kể cả chú thích do AI viết) phải đủ dấu tiếng Việt và đọc như người thật viết.
- **Chuyển động:** Dùng Framer Motion (nay là Motion) cho animation và chuyển trang. Hiệu ứng không được làm chậm lời thoại, phải tôn trọng cài đặt giảm chuyển động của hệ điều hành và chạy mượt trên điện thoại tầm trung.
- **AI & khóa API:** Từ Phase 4.5, mọi lượt gọi AI (chat, AI Đạo diễn, giám khảo eval, tạo ảnh nếu có) đi qua FreeLLMAPI chạy cục bộ, bằng một khóa thống nhất; model cho từng việc phải chỉ định rõ, không để proxy tự chọn. Hai ngoại lệ: (1) khóa YouTube Data API để dựng chỉ mục video (không phải AI, proxy không thay được); (2) phần AI xem video YouTube giữ gọi thẳng Gemini nếu proxy không chuyển được loại yêu cầu này (chốt ở Phase 4.5). Chủ dự án chấp nhận rủi ro: proxy gộp gói miễn phí của nhiều nhà cung cấp, bản thân dự án FreeLLMAPI ghi chỉ dành cho thử nghiệm cá nhân, và gói miễn phí có thể dùng nội dung chat để cải tiến sản phẩm. Web phải báo rõ điều này và nhắc người dùng không nhập thông tin cá nhân.
- **Độ tuổi:** Điều khoản Gemini API (và nhiều nhà cung cấp khác) cấm dùng cho sản phẩm hướng tới, hoặc dễ có người dưới 18 tuổi truy cập. Web phải có bước xác nhận 18+ trước khi vào trò chuyện.
- **Vận hành:** Khóa chỉ nằm phía server. Proxy chỉ nghe ở localhost, không bao giờ mở ra Internet; bản public phải chạy app và proxy trên cùng một máy (VPS hoặc máy nhà kèm tunnel cho app), không dùng nền tảng serverless. Giới hạn tần suất theo phiên cho cả chat, AI Đạo diễn và tìm video. Chạy được trên một URL public để demo.
- **Stack (chi tiết trong `STATUS.md`):** Next.js + React + TypeScript; AI qua Gemini trực tiếp tới hết Phase 4, qua FreeLLMAPI từ Phase 4.5. Giữ cố định.

## 3. Bản đồ các Phase

| Phase | Nội dung | Demo khi xong | Phụ thuộc | Ước lượng |
|---|---|---|---|---|
| 1 (xong) | Khung web, màn chọn nhân vật, chat lời thoại chạy dần với Trần Hưng Đạo, giao diện cổ phong cơ bản | Chọn Trần Hưng Đạo, hỏi đáp, chữ hiện chạy dần | — | — |
| 2 (xong) | Đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử nhập vai | Chat với cả 4 người; bộ kiểm thử ra bảng kết quả | 1 | — |
| 3 (xong) | AI Đạo diễn và minh họa **ảnh** từ kho đã duyệt, có ghi nguồn | Hỏi về trận Bạch Đằng 1288 → ảnh đúng chủ đề hiện bên cạnh lời thoại | 1 | — |
| 4 (đang QA) | Minh họa **video**: công tắc bật/tắt; tìm trong chỉ mục kênh chính chủ, AI cắt đoạn và kiểm định lúc hỏi; phát đúng đoạn; lùi về ảnh khi không có video đạt. Chạy trên Gemini trực tiếp | Bật video → nhân vật kể chuyện, ảnh hiện trước, clip đúng đoạn tới sau | 3 | 2 ngày còn lại |
| 4.5 | **Chuyển hạ tầng AI sang FreeLLMAPI**: một khóa cho chat, AI Đạo diễn, eval; chỉ định model cho từng việc; kiểm proxy có chuyển được yêu cầu xem video YouTube và có model tạo ảnh không | App chạy như Phase 4 với khóa gom về proxy; eval vẫn đạt ngưỡng | 4 | 1–2 ngày |
| 5 | **Tranh AI vẽ dự phòng** khi không có tư liệu phù hợp, gắn nhãn rõ ràng | Câu hỏi không có ảnh hay video tư liệu → hiện tranh cổ phong do AI vẽ, có nhãn | 4.5 | 3 ngày |
| 6 | **Motion & humanize**: chuyển trang, hiệu ứng khi minh họa xuất hiện, micro-interaction, hiệu ứng nền cổ phong nhẹ. Rà toàn bộ giao diện và chữ để bỏ dấu hiệu "AI làm". Hoàn thiện responsive | Chuyển cảnh mượt, minh họa hiện có hiệu ứng; bật giảm chuyển động thì hiệu ứng tắt mà app vẫn dùng đủ | 5 | 4–5 ngày |
| 7 | Ổn định & triển khai: trạng thái chờ và lỗi cho mọi luồng, giới hạn tần suất (chat, đạo diễn, tìm video), bước xác nhận 18+, thông báo về dữ liệu chat, sửa Bug #13, triển khai public (app + proxy cùng máy), kịch bản demo | Chạy trọn kịch bản demo với cả 4 nhân vật trên URL public | 6 | 3 ngày |
