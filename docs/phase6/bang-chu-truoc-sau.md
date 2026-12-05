# Chữ giao diện trước và sau Phase 6

Viết lại bằng skill humanizer. Bỏ ký tự trang trí làm icon (❖ ❀ → ←), bỏ chuỗi nối bằng dấu chấm giữa, bỏ câu hoa mỹ. Mỗi dòng chữ nói đúng một việc.

Cố ý giữ nguyên: nhãn tranh AI `Tranh minh họa do AI vẽ — không phải tư liệu lịch sử` (nhãn bắt buộc từ Phase 5), nhãn loại ảnh và loại video (`natureLabel`, `videoNatureLabel`), lời chào của nhân vật (server dùng chung), placeholder `Thưa {danh xưng}…`, các nút "Gửi", "Gửi lại", "Đóng", "Cuộc trò chuyện mới", "Xóa và bắt đầu lại", dấu "Có tư liệu", công tắc "Minh họa bằng video".

## Trang chọn nhân vật

| Chỗ | Trước | Sau |
|---|---|---|
| Dòng nhỏ trên tiêu đề | HỒI ỨC SỬ VIỆT (in hoa, giãn chữ) | Bỏ |
| Câu dẫn | Chọn một bậc danh nhân để ngồi xuống cùng đàm đạo chuyện non sông. | Hỏi chuyện bốn người từng cầm quân giữ nước, từ trận Bạch Đằng năm 938 tới Đống Đa năm 1789. |
| Câu phụ (mới, từ 640px) | (không có) | Họ trả lời bằng giọng của mình. Có ảnh hay đoạn video tư liệu hợp câu hỏi thì hiện kèm bên cạnh. |
| Năm trên thẻ | 898 – 944 (năm sinh, năm mất) | 938 · Sông Bạch Đằng (năm và trận gắn với người đó; 1288 Lại là Bạch Đằng; 1428 Bình Ngô đại cáo; 1789 Ngọc Hồi, Đống Đa) |
| Ngô Quyền | Phá quân Nam Hán trên sông Bạch Đằng năm 938, mở ra thời tự chủ lâu dài. | Cắm cọc dưới lòng sông, đợi nước triều rút rồi phá thuyền Nam Hán. |
| Trần Hưng Đạo | Quốc công Tiết chế, thống lĩnh quân Đại Việt đánh lui quân Nguyên Mông năm 1285 và 1288. | Thống lĩnh quân Đại Việt, hai lần đánh lui quân Nguyên Mông vào năm 1285 và 1288. |
| Nguyễn Trãi | Mưu sĩ của khởi nghĩa Lam Sơn, người viết Bình Ngô đại cáo. | Bày mưu cho nghĩa quân Lam Sơn, giặc Minh rút về thì viết bài cáo báo thắng trận. |
| Quang Trung | Thủ lĩnh Tây Sơn, đại phá quân Thanh mùa xuân Kỷ Dậu 1789. | Hành quân ra Bắc giữa Tết Kỷ Dậu, mấy ngày đã đánh tan quân Thanh. |
| Chữ mời bấm | Vào trò chuyện → | Trò chuyện (trình đọc màn hình: "Trò chuyện với Ngô Quyền") |
| Nhân vật chưa mở | Nhãn bo tròn "Sắp ra mắt" và câu "Xin hẹn dịp sau" | Bỏ nhãn. Trang riêng: "Phần trò chuyện với {tên} chưa làm xong." |
| Link quay lại ở trang trên | ← Về chọn nhân vật | Chọn người khác |
| Trang 404 (đường dẫn sai, thêm sau lượt QA đầu) | Trang mặc định của Next.js: "404 This page could not be found." | "Không có trang này" / "Đường dẫn này không dẫn tới cuộc trò chuyện nào. Có thể địa chỉ bị gõ sai." / nút "Về trang chọn nhân vật" |
| Nhãn vùng chọn (trình đọc màn hình) | Chọn nhân vật | Chọn người để trò chuyện |
| Thông báo AI | ❖ Nhân vật do AI nhập vai. Nội dung có thể chưa chính xác về lịch sử, hãy đối chiếu với sử liệu. | Lời nhân vật do AI viết khi nhập vai, có thể sai với sử sách. Gặp chi tiết quan trọng, bạn nên tra lại sử liệu. |
| Mô tả trang (thẻ meta) | Trò chuyện nhập vai cùng danh nhân nước Việt. | Hỏi chuyện Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi và Quang Trung, do AI nhập vai. |

## Màn chat

| Chỗ | Trước | Sau |
|---|---|---|
| Link quay lại | ← Chọn nhân vật | Dấu móc vẽ bằng SVG + "Chọn người khác" (màn hẹp chỉ có dấu, nhãn đọc: "Về trang chọn nhân vật") |
| Hủy xóa cuộc trò chuyện | Thôi | Giữ lại |
| Thông báo AI (bản gọn trên thanh) | ❖ Nhân vật do AI nhập vai. Nội dung có thể chưa chính xác về lịch sử, hãy đối chiếu với sử liệu. | Lời nhân vật do AI viết, có thể sai với sử sách. Nên tra lại sử liệu. |
| Công tắc video, màn hẹp | Minh họa bằng video | Video (nhãn đọc vẫn là "Minh họa bằng video") |
| Chờ chữ đầu | Đang ngẫm nghĩ... (ba chấm nhún) | {danh xưng} đang nghĩ cách trả lời (kèm sao trống xoay) |
| Lời bị ngắt | (Lời đáp bị ngắt giữa chừng) | Câu trả lời bị ngắt giữa chừng. |
| Nút gửi khi đang chạy | Đang đáp… | Đang trả lời |
| Gợi ý phím | Enter để gửi · Shift + Enter để xuống dòng | Nhấn Enter để gửi, Shift + Enter để xuống dòng. |
| Nhãn đọc của dấu "Có tư liệu" | Có tư liệu: hiện ảnh của lượt này ở vùng minh họa | Có tư liệu: hiện ảnh của câu trả lời này ở khung minh họa |
| Nhãn vùng lời thoại (trình đọc màn hình) | Cuộc trò chuyện | Trò chuyện với {tên} |

## Khung minh họa

| Chỗ | Trước | Sau |
|---|---|---|
| Trạng thái đầu (máy tính) | ❀ / Vùng minh họa / Khi câu chuyện nhắc tới trận đánh, di tích hay văn bản có tư liệu, minh họa sẽ hiện ở đây. | Hình vẽ riêng của nhân vật (cọc, cuộn hịch, cành thông, cành đào) / {trận}, {năm} / Khi {tên} kể tới một trận đánh, một di tích hay một áng văn có tư liệu, ảnh hoặc video sẽ hiện ở khung này. |
| Trạng thái đầu (điện thoại) | Tư liệu minh họa sẽ hiện ở đây khi có. | Có ảnh hay video hợp câu chuyện thì sẽ hiện ở dải này. |
| Đang tìm | Đang tìm tư liệu... / Đang vẽ tranh minh họa... / Đang tìm đoạn video... (ba chấm) | Giữ chữ, thay ba chấm bằng sao trống xoay và vòng vân lan ra |
| Gợi ý trên ảnh | Bấm để xem bản lớn | Xem bản lớn |
| Minh họa của lượt cũ | Ảnh của một lượt hỏi trước (tương tự cho video, tranh) | Ảnh này đi kèm một câu hỏi trước (tương tự cho video, tranh) |
| Nhãn vùng (trình đọc màn hình) | Vùng minh họa | Minh họa |
| Nguồn ảnh | Ảnh: {tác giả} · {giấy phép} · Wikimedia Commons | Ảnh của {tác giả}, giấy phép {giấy phép}, lưu tại Wikimedia Commons. (ảnh công cộng: "thuộc phạm vi công cộng") |
| Nguồn video | Video: {kênh} · đoạn 1:05–2:10 · Mở trên YouTube | Video của kênh {kênh}, trích đoạn 1:05 đến 2:10. Mở trên YouTube |
| Nguồn video, bản gọn | Video: {kênh} · đoạn 1:05–2:10 · Mở trên YouTube | Kênh {kênh}, đoạn 1:05 đến 2:10. Mở trên YouTube |
| Video không cho nhúng | Kênh không cho phát video này trên trang khác | Kênh này không cho phát video trên trang khác |
| Hết đoạn | Hết đoạn trích / Xem lại đoạn | Đã hết đoạn trích / Xem lại |
| Video lỗi | Video của lượt này hiện không phát được ở đây. | Video của câu trả lời này không phát được ở đây. |
| Đang mở video | Đang mở video... (ba chấm) | Đang mở video (kèm sao trống xoay) |

## Thông báo lỗi (`src/lib/chatProtocol.ts`)

| Mã | Trước | Sau |
|---|---|---|
| BAD_REQUEST | Câu hỏi gửi đi không hợp lệ. Hãy thử gửi lại. | Máy chủ không đọc được câu hỏi vừa gửi. Bấm Gửi lại để thử lần nữa. |
| CHARACTER_UNAVAILABLE | Nhân vật này chưa mở trò chuyện. | Nhân vật này chưa mở để trò chuyện. |
| NOT_CONFIGURED | Máy chủ chưa được cấu hình khóa AI. Hãy kiểm tra file .env rồi khởi động lại. | Máy chủ chưa có khóa AI. Điền khóa vào file .env rồi khởi động lại máy chủ. |
| AUTH | Dịch vụ AI từ chối khóa truy cập (khóa sai hoặc đã hết hạn). Hãy kiểm tra khóa trong .env rồi gửi lại. | Dịch vụ AI không nhận khóa truy cập, có thể khóa sai hoặc đã hết hạn. Kiểm tra khóa trong .env rồi gửi lại. |
| QUOTA | Tất cả khóa AI đều đã hết hạn mức tạm thời. Hãy chờ ít phút rồi gửi lại. | Các khóa AI đã dùng hết hạn mức tạm thời. Đợi vài phút rồi gửi lại. |
| TIMEOUT | Dịch vụ AI phản hồi quá chậm. Hãy gửi lại. | Dịch vụ AI trả lời quá chậm nên câu này bị bỏ dở. Bấm Gửi lại để thử lần nữa. |
| UPSTREAM_UNREACHABLE | Máy chủ không kết nối được tới dịch vụ AI. Hãy kiểm tra mạng rồi gửi lại. | Máy chủ không kết nối được tới dịch vụ AI. Kiểm tra mạng của máy chủ rồi gửi lại. |
| UPSTREAM_ERROR | Dịch vụ AI đang gặp trục trặc. Hãy gửi lại sau giây lát. | Dịch vụ AI đang trục trặc. Đợi một lát rồi gửi lại. |
| EMPTY | {nhân vật} chưa đáp được câu này. Hãy gửi lại hoặc hỏi theo cách khác. | {nhân vật} chưa trả lời được câu này. Gửi lại, hoặc hỏi theo cách khác. |
| INTERRUPTED | Kết nối bị ngắt khi {nhân vật} đang trả lời. Hãy gửi lại. | Kết nối bị ngắt khi {nhân vật} đang trả lời. Bấm Gửi lại để hỏi lại câu này. |
| NETWORK | Không kết nối được tới máy chủ. Hãy kiểm tra mạng rồi gửi lại. | Không kết nối được tới máy chủ. Kiểm tra mạng rồi gửi lại. |

## Intro

| Chỗ | Trước | Sau |
|---|---|---|
| Màn mở đầu (mới) | (không có) | "Đại Việt Họa Ký" viết ra bằng nét cọ, ấn son "Họa Ký" đóng xuống |
