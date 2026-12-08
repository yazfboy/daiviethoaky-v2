# PLAN.md — Đại Việt Họa Ký

## 1. Mục tiêu & Phạm vi

**Bài toán cốt lõi:** Làm một web nhập vai cổ phong để người dùng trò chuyện trực tiếp với danh nhân Việt Nam. Song song với lời thoại, "AI Đạo diễn" chọn và hiện minh họa khớp với điều nhân vật đang kể: sa bàn trận đánh động, ảnh tư liệu từ nguồn hợp lệ, hoặc tranh do AI vẽ khi không có tư liệu phù hợp.

**Đối tượng:** người dùng từ 18 tuổi trở lên.

**In-scope (MVP):**
- 4 nhân vật: Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi, Quang Trung (Nguyễn Huệ). Mỗi người có giọng văn, cách xưng hô và hiểu biết đúng thời đại của mình.
- Chat bằng chữ, lời thoại hiện chạy dần. Lịch sử hội thoại giữ trong trình duyệt, tách riêng theo từng nhân vật.
- AI Đạo diễn: mỗi lượt trả lời tự quyết định minh họa bằng gì. Thứ tự: sa bàn (khi lượt đó kể về một trận có trong kho sa bàn) → ảnh tư liệu → tranh AI → không minh họa.
- Sa bàn trận đánh (từ Phase 8): bản đồ chiến thuật động, mũi tên hướng đánh và ký hiệu các đạo quân, chia từng giai đoạn diễn biến. Sa bàn hiện đúng giai đoạn nhân vật đang kể; người dùng bấm tới/lui để xem các giai đoạn khác. Bản đầu 4 trận: Bạch Đằng 938, Bạch Đằng 1288, Chi Lăng – Xương Giang 1427, Ngọc Hồi – Đống Đa 1789.
- Mọi ảnh tư liệu đều hiện nguồn và link gốc; sa bàn ghi nguồn sử liệu của từng giai đoạn.
- Giao diện cổ phong có chất riêng, không mang dáng "web do AI làm"; có chuyển động, hiệu ứng và chuyển trang mượt.
- Nhận diện (từ Phase 9): logo của app (file PNG "logo DVHK" của chủ dự án) thay cho ấn "Ký" ở mọi nơi; intro có con rồng bay ra từ logo quét qua màn hình; mỗi lần vào trò chuyện có rồng bay chuyển cảnh; mỗi nhân vật có một chân dung minh họa, cả 4 cùng một phong cách.
- Âm thanh (từ Phase 10): tiếng rồng gầm và tiếng lửa đi kèm các cảnh rồng bay; lời đáp của nhân vật được đọc bằng giọng nam hào hùng (cả 4 người có thể dùng chung một giọng); có nút tắt/bật âm thanh và giọng đọc.

**Out-of-scope:** đăng nhập/tài khoản, lưu lịch sử phía server · nhận giọng nói của người dùng (STT) · minh họa bằng video (đã có ở Phase 4, gỡ ở Phase 8, code cất ở nhánh riêng) · AI sinh video · sa bàn do AI tự dựng lúc hỏi · tải về, cào hoặc lưu trữ lại media lấy từ web · nhân vật ngoài 4 người, hội thoại nhiều nhân vật cùng lúc · app mobile native · trang quản trị nội dung · thanh toán · đa ngôn ngữ · proxy gộp khóa (FreeLLMAPI), đã thử và bỏ.

## 2. Ràng buộc cấp cao

- **Nền tảng:** Web app, ưu tiên desktop, trên mobile vẫn phải dùng được. Ngôn ngữ: tiếng Việt.
- **Thời gian thực:** Minh họa chạy song song, không được làm chậm hay chặn lời thoại. Minh họa trễ hoặc lỗi thì chat vẫn chạy bình thường. Minh họa tới muộn thì gắn vào đúng lượt của nó, không chiếm chỗ của lượt mới hơn.
- **Bản quyền media:** Ảnh chỉ nhúng từ Wikimedia Commons, không tải về, không cào, không host lại.
- **Sa bàn:** Dữ liệu từng trận (giai đoạn, vị trí, hướng đánh, chú thích, nguồn) được soạn sẵn và duyệt sử trước khi lên web; AI Đạo diễn chỉ chọn trận và giai đoạn. Bản đồ, ký hiệu và chữ do dự án tự làm; không sao chép hay đồ lại bản đồ, hình vẽ, chữ của trang hoặc sách khác. Vị trí và hướng đánh còn tranh cãi thì vẽ nét đứt và ghi "vị trí gần đúng". Nhân vật chỉ được xem sa bàn của trận xảy ra trước hoặc trong đời mình.
- **Tranh AI:** Chỉ dùng khi không có tư liệu phù hợp. Luôn gắn nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử". Nguồn vẽ: Cloudflare Workers AI, model FLUX-1-schnell, gói miễn phí; Gemini Vision kiểm tranh trước khi hiện.
- **Độ chính xác lịch sử:** Nhân vật không bịa sự kiện hay trích dẫn. Minh họa phải đúng chủ đề, đúng thời kỳ và đúng trọng tâm câu hỏi; thà không có còn hơn sai. Câu hỏi về thời sau hoặc chủ đề nhạy cảm được xử lý khéo trong vai, không vỡ vai, không phát ngôn về chính trị đương đại.
- **Nhận diện thị giác:** Không mang dáng "web do AI làm". Tránh gradient tím–xanh, font mặc định, emoji làm icon, thẻ kính mờ, bố cục "hero + N thẻ" đại trà, dòng chữ nhỏ in hoa giãn chữ đặt trên tiêu đề, câu chữ sáo rỗng. Dùng chất liệu cổ phong Việt và font hiển thị tiếng Việt có dấu chuẩn. Mọi chữ hiện ra (kể cả chữ do AI viết) phải đủ dấu tiếng Việt và đọc như người thật viết.
- **Chân dung nhân vật:** Là tranh minh họa cách điệu, không phải ảnh giả chụp; tạo một lần (không gọi AI lúc người dùng vào web); cả 4 cùng phong cách, trang nghiêm, trang phục đúng thời kỳ; không có chữ hay triện giả; không mô phỏng tượng, tranh hay diễn viên cụ thể nào. Web ghi rõ chân dung là tranh minh họa, không phải chân dung thật. Chủ dự án duyệt từng ảnh.
- **Âm thanh:** Trình duyệt chặn phát tiếng khi người dùng chưa bấm gì, nên âm thanh chỉ phát sau khi người dùng đã tương tác; không có thì im lặng, không lỗi. Luôn có nút tắt/bật, trình duyệt nhớ lựa chọn. Tiếng hiệu ứng chỉ dùng nguồn có giấy phép cho phép dùng (vd: CC0) hoặc tự tạo, ghi nguồn trong tài liệu; không lấy tiếng từ phim hay game. Giọng đọc do AI tạo, web ghi rõ điều này; không nhái giọng một người thật cụ thể. Khóa dịch vụ giọng đọc chỉ nằm phía server, có giới hạn tần suất như các luồng AI khác. Âm thanh không được làm chậm chữ đầu.
- **Chuyển động:** Dùng Motion (Framer Motion) cho animation và chuyển trang. Intro tối đa 5 giây, bỏ qua được, chỉ phát đủ ở lần đầu trong phiên; rồng chuyển cảnh vào trò chuyện tối đa 1,2 giây. Hiệu ứng không được làm chậm lời thoại, phải tôn trọng cài đặt giảm chuyển động của hệ điều hành và chạy mượt trên điện thoại tầm trung.
- **AI & khóa API:** Gemini gói miễn phí, gọi thẳng, xoay vòng nhiều khóa thuộc các project khác nhau (key pool) cho chat, AI Đạo diễn, kiểm tranh và eval; Cloudflare Workers AI để vẽ tranh. Chủ dự án chấp nhận rủi ro: xoay khóa trái điều khoản Google về hạn mức, khóa có thể bị chặn bất cứ lúc nào. Gói miễn phí có thể dùng nội dung chat để cải tiến sản phẩm; web đã báo người dùng ở bước 18+.
- **Độ tuổi:** Điều khoản Gemini API cấm dùng cho sản phẩm hướng tới, hoặc dễ có người dưới 18 tuổi truy cập. Web có bước xác nhận 18+ trước khi vào trò chuyện.
- **Vận hành:** App chạy trên Render (web service gói miễn phí, vùng Oregon vì Gemini từ chối IP Singapore); trang github.io chỉ làm cổng vào. Gói miễn phí ngủ sau 15 phút không có truy cập và mất file ghi trên đĩa khi khởi động lại, nên app phải chịu được việc mất bộ nhớ đệm và tranh đã vẽ. Có giới hạn tần suất cho mọi luồng gọi AI.
- **Stack (chi tiết trong `STATUS.md`):** Next.js + React + TypeScript; Gemini gọi thẳng qua SDK chính thức, có key pool; vẽ tranh qua Cloudflare Workers AI. Giữ cố định.

## 3. Bản đồ các Phase

| Phase | Nội dung | Demo khi xong | Phụ thuộc | Ước lượng |
|---|---|---|---|---|
| 1 (xong) | Khung web, màn chọn nhân vật, chat lời thoại chạy dần, giao diện cổ phong cơ bản | Chọn nhân vật, hỏi đáp, chữ hiện chạy dần | — | — |
| 2 (xong) | Đủ 4 nhân vật, chất lượng nhập vai, bộ kiểm thử nhập vai | Chat với cả 4 người; bộ kiểm thử ra bảng kết quả | 1 | — |
| 3 (xong) | AI Đạo diễn và minh họa **ảnh** từ kho đã duyệt, có ghi nguồn | Hỏi về trận Bạch Đằng 1288 → ảnh đúng chủ đề | 1 | — |
| 4 (xong, gỡ ở Phase 8) | Minh họa **video** tìm và cắt lúc hỏi | — | 3 | — |
| 5 (xong) | **Tranh AI vẽ dự phòng**, gắn nhãn rõ ràng | Câu hỏi không có tư liệu → tranh cổ phong có nhãn | 4 | — |
| 6 (xong) | **Motion & humanize**: intro, nền trống đồng, hero, chuyển trang, hiệu ứng, responsive | Chuyển cảnh mượt; giảm chuyển động vẫn dùng đủ | 5 | — |
| 7 (xong) | Ổn định & triển khai: trạng thái chờ/lỗi, giới hạn tần suất, 18+, thông báo dữ liệu, sửa bug, Render + cổng github.io, kịch bản demo | Kịch bản demo chạy trọn trên URL public | 6 | — |
| 8 (QA PASS, còn AC10) | **Sa bàn trận đánh động** thay cho video: gỡ toàn bộ phần video; dữ liệu 4 trận soạn sẵn và duyệt sử; bản đồ tự vẽ, mũi tên và ký hiệu quân chuyển động theo từng giai đoạn; sa bàn theo lượt kể + nút tới/lui; cập nhật kịch bản demo | Hỏi Ngô Quyền về trận Bạch Đằng → sa bàn vẽ giai đoạn đang kể, bấm tới để xem nhử địch, đánh khi nước rút | 7 | 5–6 ngày |
| 9 (xong) | **Nhận diện & rồng chuyển cảnh**: logo DVHK thay ấn "Ký" (intro, cổng github.io, đầu trang, favicon); intro rồng bay ra từ logo quét qua màn hình vào màn chính; rồng bay chuyển cảnh khi vào trò chuyện; 4 chân dung anh hùng cùng phong cách thay ấn tên ở thẻ nhân vật và đầu màn chat | Mở web → logo, rồng bay ra chuyển vào màn chính; bấm một nhân vật → rồng quét qua, vào chat có chân dung người đó | 8 | 4–5 ngày |
| 10 | **Âm thanh**: tiếng rồng gầm và tiếng lửa cho intro và rồng chuyển cảnh; giọng đọc hào hùng cho lời đáp của nhân vật (chọn dịch vụ giọng đọc tiếng Việt sau khi nghe thử); nút tắt/bật âm thanh và giọng đọc | Bấm vào một nhân vật → rồng bay kèm tiếng gầm và tiếng lửa; nhân vật trả lời → chữ chạy và giọng đọc vang lên | 9 | 4–5 ngày |
