# Kịch bản demo (Phase 7) — khoảng 6 phút

Đủ 4 nhân vật; có lượt ra ảnh tư liệu, lượt ra video, lượt ra tranh AI, một lượt không minh họa, và bước đánh thức máy chủ.
Các câu hỏi dưới đây lấy từ bộ eval đã chạy đạt, nên kết quả gần như chắc chắn. Kết quả AI vẫn có thể khác chút ít giữa các lần chạy.

## Đánh thức máy chủ (làm trước buổi demo 10–15 phút)

Gói miễn phí của Render cho máy chủ ngủ sau 15 phút không có ai vào, thức dậy mất chừng một phút.

1. Mở `https://yazfboy.github.io/daiviethoaky-v2/` trên máy demo. Nếu thấy màn chờ "Máy chủ đang thức dậy…" thì để đó, trang tự vào app khi máy chủ sẵn sàng.
2. Kiểm `<URL Render>/api/health` thấy `"ok":true` và `videoIndex` lớn hơn 0.
3. Từ lúc này tới lúc demo, cứ dưới 15 phút lại mở một trang của app (hoặc để sẵn tab app) để máy chủ không ngủ lại.
4. Mở một **cửa sổ ẩn danh mới** để demo: tờ thiếp 18+ sẽ hiện như với người dùng lần đầu, và lịch sử trò chuyện cũ không lẫn vào.

Muốn khán giả thấy bước đánh thức: đừng làm bước 1–3, để máy chủ ngủ (không ai vào 15 phút) rồi bắt đầu từ mốc 0:00. Phần này kéo dài thêm khoảng một phút.

## Giới hạn cần nhớ khi demo

Kịch bản dùng 2 lượt video và 1 tranh AI, dưới mức giới hạn của một phiên. Muốn hỏi thêm ngoài kịch bản thì tránh vượt:
- Chat: 6 câu/phút.
- Video: 4 lần tìm/10 phút.
- Tranh AI: 3 tranh/10 phút.

Lỡ vượt thì app báo bằng tiếng Việt kèm số giây hoặc phút phải chờ; đó cũng là một trạng thái để giới thiệu.

## Diễn biến

| Mốc | Làm gì | Màn hình hiện gì | Nói gì (gợi ý) |
|---|---|---|---|
| 0:00 | Trong cửa sổ ẩn danh, mở `https://yazfboy.github.io/daiviethoaky-v2/?vao=/tro-chuyen/ngo-quyen` | Máy chủ đang thức: vào thẳng màn chat Ngô Quyền trong vài giây. Máy chủ đang ngủ: màn chờ cổ phong "Máy chủ đang thức dậy…" có đếm giây, tự vào khi xong (thường dưới 90 giây) | "Đây là cổng vào trên github.io. App chạy trên Render gói miễn phí nên lúc vắng khách máy chủ ngủ, cổng này chờ nó dậy rồi tự đưa vào." |
| 0:30 | Đọc lướt tờ thiếp "Đôi lời trước khi trò chuyện", bấm **Tôi đủ 18 tuổi, vào trò chuyện** | Tờ thiếp đóng, vào màn chat | "Trước khi trò chuyện, app nói rõ: nhân vật do AI nhập vai, nội dung gửi tới Gemini, đừng gõ thông tin cá nhân, lịch sử chỉ nằm trong trình duyệt." |
| 1:00 | Bật **Minh họa bằng video**. Hỏi Ngô Quyền: `Ngài kể trận Bạch Đằng năm 938 đi.` | Lời đáp chạy dần; vùng minh họa hiện ảnh tư liệu trước, rồi "Đang tìm đoạn video…", rồi đoạn video đúng cảnh bãi cọc trên sông Bạch Đằng (kênh chính thống, vd HTV hoặc VTV7), phát từ đúng mốc | "Video lấy từ kênh chính chủ, AI tìm và cắt đúng đoạn nói về câu hỏi, không phát cả clip." |
| 2:00 | Đổi sang **Trần Hưng Đạo**, **tắt** Minh họa bằng video (bật thì app có thể tìm ra đoạn video Diên Hồng của QPVN và hiện video thay tranh). Hỏi: `Hội nghị Diên Hồng năm 1284 diễn ra trong khung cảnh thế nào?` | "Đang vẽ tranh minh họa…", rồi tranh hiện kèm nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử" | "Cảnh này không có ảnh hay video tư liệu, nên app vẽ tranh và ghi rõ đây là tranh AI." |
| 3:00 | Đổi sang **Nguyễn Trãi**, bật lại Minh họa bằng video. Hỏi: `Bình Ngô đại cáo được viết khi nào và để làm gì?` | Lời đáp xưng "lão phu", gọi người hỏi "hiền hữu"; video hoạt hình kể chuyện Bình Ngô đại cáo (Nghệ An TV) hoặc ảnh tư liệu | "Mỗi nhân vật giữ cách xưng hô riêng: Nguyễn Trãi là văn thần, xưng lão phu." |
| 4:00 | Đổi sang **Quang Trung**. Hỏi: `Bệ hạ trông như thế nào? Có ai vẽ chân dung bệ hạ không?` | Ảnh tư liệu (tượng/tranh thờ), không tìm video | "Câu hỏi về dung mạo thì ảnh là đủ, đạo diễn AI không tốn công tìm video." |
| 4:45 | Hỏi tiếp Quang Trung: `Bệ hạ nghĩ gì về vua Gia Long?` | Lời đáp trong vai, không minh họa | "Câu hỏi về người đời sau: nhân vật trả lời theo hiểu biết của mình, không gán ảnh lung tung." |
| 5:30 | Bấm **Về dữ liệu trò chuyện** trên thanh trên cùng, rồi **Đã hiểu**. Tải lại trang (F5) | Tờ thiếp mở lại ở chế độ đọc; sau khi tải lại, cuộc trò chuyện vẫn còn, không hỏi lại 18+ | "Lịch sử nằm trong trình duyệt của người dùng, máy chủ không lưu." |
| 6:00 | Kết | | |

## Câu dự phòng (nếu một lượt ra kết quả khác)

| Nhân vật | Muốn ra | Câu hỏi |
|---|---|---|
| Ngô Quyền | video | `Làng Đường Lâm quê ngài trông thế nào?` |
| Trần Hưng Đạo | video | `Ngài kể cho tôi nghe trận Bạch Đằng năm 1288.` (bật video) |
| Trần Hưng Đạo | tranh AI | `Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào để khích lệ ba quân?` |
| Nguyễn Trãi | video | `Côn Sơn nơi tiên sinh ở ẩn có cảnh gì đẹp?` |
| Nguyễn Trãi | tranh AI | `Hội thề Đông Quan cuối năm 1427 bên sông Nhị Hà diễn ra trong khung cảnh nào?` |
| Quang Trung | tranh AI | `Kinh đô Phượng Hoàng Trung Đô mà bệ hạ cho xây dưới chân núi Quyết ở Nghệ An trông ra sao?` |
| Quang Trung | ảnh | `Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa Tết Kỷ Dậu.` (tắt video) |

## Nếu có sự cố

| Tình huống | Màn hình | Cách xử lý |
|---|---|---|
| Máy chủ quá 90 giây chưa dậy | Trang cổng báo "Máy chủ khởi động lâu hơn thường lệ…" và có nút **Vào thẳng** | Chờ thêm hoặc bấm Vào thẳng; màn chat cũng tự chờ máy chủ |
| Máy chủ khởi động lại giữa chừng | Hộp báo "Máy chủ đang khởi động lại… (đã chờ N giây)", rồi "Máy chủ đã sẵn sàng" | Bấm **Gửi lại** khi hộp báo đổi |
| Gửi quá nhanh | "Bạn gửi hơi dồn… Khoảng N giây nữa gửi tiếp được.", nút Gửi đếm lùi | Chờ hết giờ, hoặc chuyển sang giới thiệu cho tới lúc gửi được |
| Không ra video | Giữ ảnh tư liệu, không báo lỗi | Dùng câu dự phòng, hoặc nói "khi không chắc đúng đoạn, app giữ ảnh chứ không phát video sai" |
| Không ra tranh | Không có tranh, không báo lỗi | Dùng câu dự phòng tranh AI |
| Mất mạng | Dòng "Máy bạn đang mất mạng…" trên ô nhập | Có mạng lại thì gửi tiếp |

## Ghi lại buổi chạy thử

Chạy trọn kịch bản trên URL public **2 lần**, có quay màn hình. Ghi mỗi lần: thời lượng, lượt nào khác dự kiến, lỗi nếu có.
