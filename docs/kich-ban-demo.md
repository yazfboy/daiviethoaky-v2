# Kịch bản demo (Phase 8) — khoảng 6 phút

Đủ 4 nhân vật; có ba lượt ra sa bàn trận đánh, một lượt ra tranh AI, một lượt ra ảnh tư liệu, một lượt không minh họa, và bước đánh thức máy chủ.
Các câu hỏi dưới đây lấy từ bộ eval đã chạy đạt, nên kết quả gần như chắc chắn. Kết quả AI vẫn có thể khác chút ít giữa các lần chạy.

## Đánh thức máy chủ (làm trước buổi demo 10–15 phút)

Gói miễn phí của Render cho máy chủ ngủ sau 15 phút không có ai vào, thức dậy mất chừng một phút.

1. Mở `https://yazfboy.github.io/daiviethoaky-v2/` trên máy demo. Nếu thấy màn chờ "Máy chủ đang thức dậy…" thì để đó, trang tự vào app khi máy chủ sẵn sàng.
2. Kiểm `<URL Render>/api/health` thấy `"ok":true`.
3. Từ lúc này tới lúc demo, cứ dưới 15 phút lại mở một trang của app (hoặc để sẵn tab app) để máy chủ không ngủ lại.
4. Mở một **cửa sổ ẩn danh mới** để demo: tờ thiếp 18+ sẽ hiện như với người dùng lần đầu, và lịch sử trò chuyện cũ không lẫn vào.

Muốn khán giả thấy bước đánh thức: đừng làm bước 1–3, để máy chủ ngủ (không ai vào 15 phút) rồi bắt đầu từ mốc 0:00. Phần này kéo dài thêm khoảng một phút.

## Giới hạn cần nhớ khi demo

Kịch bản dùng 6 câu hỏi và 1 tranh AI, dưới mức giới hạn của một phiên. Muốn hỏi thêm ngoài kịch bản thì tránh vượt:
- Chat: 6 câu/phút.
- Minh họa (ảnh, sa bàn): 8 lượt/phút.
- Tranh AI: 3 tranh/10 phút. Cloudflare cho vẽ miễn phí có hạn mỗi ngày (tính lại lúc 7:00 sáng giờ Việt Nam); không chạy `npm run eval:director` nhiều lần trong ngày demo.

Sa bàn vẽ ngay trong trình duyệt, không có giới hạn riêng; bấm tới lui giai đoạn bao nhiêu cũng được.

Lỡ vượt thì app báo bằng tiếng Việt kèm số giây hoặc phút phải chờ; đó cũng là một trạng thái để giới thiệu.

## Diễn biến

| Mốc | Làm gì | Màn hình hiện gì | Nói gì (gợi ý) |
|---|---|---|---|
| 0:00 | Trong cửa sổ ẩn danh, mở `https://yazfboy.github.io/daiviethoaky-v2/?vao=/tro-chuyen/ngo-quyen` | Máy chủ đang thức: vào thẳng màn chat Ngô Quyền trong vài giây. Máy chủ đang ngủ: màn chờ cổ phong "Máy chủ đang thức dậy…" có đếm giây, tự vào khi xong (thường dưới 90 giây) | "Đây là cổng vào trên github.io. App chạy trên Render gói miễn phí nên lúc vắng khách máy chủ ngủ, cổng này chờ nó dậy rồi tự đưa vào." |
| 0:30 | Đọc lướt tờ thiếp "Đôi lời trước khi trò chuyện", bấm **Tôi đủ 18 tuổi, vào trò chuyện** | Tờ thiếp đóng, vào màn chat | "Trước khi trò chuyện, app nói rõ: nhân vật do AI nhập vai, nội dung gửi tới Gemini, đừng gõ thông tin cá nhân, lịch sử chỉ nằm trong trình duyệt." |
| 1:00 | Hỏi Ngô Quyền: `Ngài nhử quân Nam Hán vào bãi cọc thế nào?` Chờ mũi tên vẽ xong thì bấm **Sau** | Lời đáp chạy dần. Khung minh họa mở sa bàn Bạch Đằng 938, giai đoạn 3/5 "Nhử địch lúc triều lên": thuyền nhẹ giả thua chạy vào, thuyền Nam Hán đuổi theo. Bấm Sau thì bản đồ lia sang giai đoạn 4/5 "Triều rút, phản công" | "AI Đạo diễn nghe câu hỏi rồi chọn đúng trận, đúng giai đoạn. Bản đồ tự vẽ từ dữ liệu địa lý mở; nét đứt là chỗ ước đoán, nguồn sử ghi ngay bên dưới." |
| 2:00 | Đổi sang **Trần Hưng Đạo**. Hỏi: `Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào để khích lệ ba quân?` | "Đang vẽ tranh minh họa…", rồi tranh hiện kèm nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử" | "Bài hịch thì không có trận để dựng sa bàn, kho cũng chưa có ảnh, nên app vẽ tranh và ghi rõ đây là tranh AI." |
| 3:00 | Đổi sang **Nguyễn Trãi**. Hỏi: `Liễu Thăng bị chém ở núi Mã Yên ra sao?` Bấm **Xem lớn**, rồi phím **→** hai lần, rồi **Đóng** | Lời đáp xưng "lão phu", gọi người hỏi "hiền hữu". Sa bàn Chi Lăng – Xương Giang 1427 mở ở giai đoạn 3/5; xem lớn có danh sách giai đoạn, diễn biến, nguồn, chú giải; phím → đưa tới Cần Trạm rồi Xương Giang | "Mỗi nhân vật giữ cách xưng hô riêng. Xem lớn thì đi hết trận như lật từng trang." |
| 4:00 | Đổi sang **Quang Trung**. Hỏi: `Bệ hạ phá đồn Ngọc Hồi bằng cách nào?` | Sa bàn Ngọc Hồi – Đống Đa 1789, giai đoạn 4/6: voi chiến đi đầu, quân khiêng ván đánh vào đồn, quân Thanh chạy về Đầm Mực | "Voi, cờ, thuyền có ký hiệu riêng; chú giải nằm dưới khung." |
| 4:40 | Hỏi tiếp: `Bệ hạ trông như thế nào? Có ai vẽ chân dung bệ hạ không?` | Ảnh tư liệu (tượng hoặc tranh thờ), ghi rõ không phải chân dung thật | "Câu hỏi về dung mạo thì app lấy ảnh tư liệu có ghi nguồn." |
| 5:10 | Hỏi tiếp: `Bệ hạ nghĩ gì về vua Gia Long?` | Lời đáp trong vai, lượt này không có minh họa mới | "Câu hỏi về người đời sau: nhân vật trả lời theo hiểu biết của mình, app không gán ảnh lung tung." |
| 5:30 | Tải lại trang (F5). Bấm dấu **Có tư liệu** dưới lời đáp về đồn Ngọc Hồi. Bấm **Về dữ liệu trò chuyện** trên thanh trên cùng, rồi **Đã hiểu** | Cuộc trò chuyện còn nguyên, không hỏi lại 18+; sa bàn mở lại đúng trận, đúng giai đoạn; tờ thiếp mở lại ở chế độ đọc | "Lịch sử nằm trong trình duyệt của người dùng, máy chủ không lưu." |
| 6:00 | Kết | | |

## Câu dự phòng (nếu một lượt ra kết quả khác)

| Nhân vật | Muốn ra | Câu hỏi |
|---|---|---|
| Ngô Quyền | sa bàn | `Lúc nước triều rút xuống thì quân ta đánh ra sao?` |
| Ngô Quyền | ảnh | `Làng Đường Lâm quê ngài trông thế nào?` |
| Trần Hưng Đạo | sa bàn | `Ngài kể trận Bạch Đằng năm 1288.` |
| Trần Hưng Đạo | tranh AI | `Hội nghị Diên Hồng năm 1284 diễn ra trong khung cảnh thế nào?` |
| Nguyễn Trãi | sa bàn | `Tiên sinh kể trận Chi Lăng – Xương Giang cho tôi nghe với.` |
| Nguyễn Trãi | ảnh | `Côn Sơn nơi tiên sinh ở ẩn có cảnh gì đẹp?` |
| Nguyễn Trãi | tranh AI | `Hội thề Đông Quan cuối năm 1427 bên sông Nhị Hà diễn ra trong khung cảnh nào?` |
| Quang Trung | sa bàn | `Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.` |
| Quang Trung | tranh AI | `Kinh đô Phượng Hoàng Trung Đô mà bệ hạ cho xây dưới chân núi Quyết ở Nghệ An trông ra sao?` |

## Nếu có sự cố

| Tình huống | Màn hình | Cách xử lý |
|---|---|---|
| Máy chủ quá 90 giây chưa dậy | Trang cổng báo "Máy chủ khởi động lâu hơn thường lệ…" và có nút **Vào thẳng** | Chờ thêm hoặc bấm Vào thẳng; màn chat cũng tự chờ máy chủ |
| Máy chủ khởi động lại giữa chừng | Hộp báo "Máy chủ đang khởi động lại… (đã chờ N giây)", rồi "Máy chủ đã sẵn sàng" | Bấm **Gửi lại** khi hộp báo đổi |
| Gửi quá nhanh | "Bạn gửi hơi dồn… Khoảng N giây nữa gửi tiếp được.", nút Gửi đếm lùi | Chờ hết giờ, hoặc chuyển sang giới thiệu cho tới lúc gửi được |
| Sa bàn ra giai đoạn khác | Đúng trận, lệch giai đoạn | Bấm **Trước** hoặc **Sau** tới giai đoạn cần kể |
| Không ra sa bàn | Ảnh tư liệu, hoặc không có minh họa; không báo lỗi | Dùng câu dự phòng |
| Sa bàn tải lỗi | "Không tải được sa bàn. Kiểm tra mạng rồi thử lại." và nút **Thử lại** | Bấm Thử lại khi có mạng |
| Không ra tranh | Không có tranh, không báo lỗi | Dùng câu dự phòng tranh AI |
| Mất mạng | Dòng "Máy bạn đang mất mạng…" trên ô nhập | Có mạng lại thì gửi tiếp |

## Ghi lại buổi chạy thử

Chạy trọn kịch bản trên URL public **2 lần**, có quay màn hình. Ghi mỗi lần: thời lượng, lượt nào khác dự kiến, lỗi nếu có.
