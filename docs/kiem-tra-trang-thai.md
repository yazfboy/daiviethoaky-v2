# Danh sách kiểm tra trạng thái chờ và lỗi (Phase 7, AC6)

Chạy trên URL public (`https://<app>.onrender.com`), trình duyệt máy tính và điện thoại (khung 375 px).
Mỗi dòng ghi Đạt / Không đạt và ảnh chụp. "Không treo" nghĩa là sau khi lời báo hiện, vẫn gõ được, bấm được, đổi nhân vật được.

Cách tạo tình huống:
- **Mất mạng:** DevTools → Network → Offline (hoặc tắt Wi-Fi điện thoại).
- **Máy chủ khởi động lại:** Render Dashboard → service → Manual Deploy → Restart service (hoặc chờ máy chủ ngủ sau 15 phút không có ai vào).
- **Vượt giới hạn:** gửi dồn liên tiếp; mức mặc định ở bảng cuối trang.
- **Tranh của lượt cũ bị mất:** có một lượt có tranh AI, rồi khởi động lại service (ổ đĩa bị xóa), rồi tải lại trang chat.

## 1. Chat (lời thoại)

| # | Tình huống | Mong đợi |
|---|---|---|
| C1 | Gửi câu hỏi bình thường | Bong bóng "… đang nghĩ cách trả lời" có sao xoay, rồi chữ chạy dần; nút Gửi đổi thành "Đang trả lời" |
| C2 | Gửi 7 câu liền trong 1 phút | Câu thứ 7: hộp báo "Bạn gửi hơi dồn, máy chủ cần nghỉ một nhịp. Khoảng N giây nữa gửi tiếp được.", số giây đếm lùi; nút Gửi hiện "Chờ N giây"; hết giờ thì báo "Đã hết lúc chờ…" và Gửi lại bấm được |
| C3 | Câu trả lời bị ngắt giữa chừng (tắt mạng khi đang chạy chữ) | Giữ phần chữ đã có, dòng "Câu trả lời bị ngắt giữa chừng.", hộp báo có Gửi lại / Đóng |
| C4 | Dịch vụ AI chậm hoặc lỗi | Hộp báo tiếng Việt thân thiện, không nhắc tới ".env" hay khóa |
| C5 | Tải lại trang khi đang trả lời | Câu hỏi cuối còn đó, hộp báo cho Gửi lại |
| C6 | Chưa đăng nhập, hoặc phiên đã hết (xóa cookie `dvhk_phien`, gửi) | Sang trang đăng nhập, xong quay lại đúng cuộc đang mở; gọi thẳng `POST /api/chat` không có phiên trả 401 `AUTH_REQUIRED` |
| C7 | Trình duyệt hết chỗ lưu (localStorage đầy) | Nhân vật vẫn trả lời; dòng nhỏ "Trình duyệt hết chỗ lưu…"; cuộc cũ không bị tự xóa; xóa bớt cuộc ở trang Lịch sử thì lưu lại được |
| C8 | Cuộc đang mở bị xóa ở một thẻ khác, rồi gửi câu mới | Vẫn trả lời, báo "Cuộc trò chuyện này vừa bị xóa ở một thẻ khác…" kèm nút Mở cuộc mới; cuộc đã xóa không sống lại |

## 2. Ảnh tư liệu

| # | Tình huống | Mong đợi |
|---|---|---|
| A1 | Hỏi câu có ảnh (vd hỏi Nguyễn Trãi "Côn Sơn nơi tiên sinh ở ẩn có cảnh gì đẹp?") | Vùng minh họa "Đang tìm tư liệu…", ảnh mở ra sau khi chữ bắt đầu chạy |
| A2 | Ảnh lỗi tải | Không hiện khung vỡ, vùng minh họa giữ trạng thái trước |
| A3 | Gửi dồn quá mức đạo diễn (9 câu/phút) | Dòng báo trong vùng minh họa: "Lượt này không có minh họa vì câu hỏi đến liền nhau. Chừng N phút nữa sẽ có lại.", lời thoại vẫn chạy |

## 3. Sa bàn (Phase 8)

| # | Tình huống | Mong đợi |
|---|---|---|
| S1 | Hỏi Ngô Quyền "Ngài nhử quân Nam Hán vào bãi cọc thế nào?" | "Đang tìm tư liệu…", rồi sa bàn Bạch Đằng 938 mở đúng giai đoạn nhử địch, mũi tên vẽ dần; có chú giải, dòng "Sơ đồ gần đúng" và nguồn |
| S2 | Bấm "Sau" / "Trước" (hoặc phím ← →) | Đổi giai đoạn, bản đồ lia và phóng tới vùng của giai đoạn đó |
| S3 | Bật giảm chuyển động của hệ điều hành | Mỗi giai đoạn hiện thẳng trạng thái cuối, nút tới/lui vẫn dùng được |
| S4 | Hỏi Ngô Quyền về trận năm 1288 | Không hiện sa bàn 1288 (trận sau đời nhân vật) |
| S5 | Lịch sử cũ có video (Phase 4) | Thẻ link "Mở trên YouTube từ mm:ss", không nhúng trình phát, không gọi tới YouTube cho tới khi bấm |

## 4. Tranh AI

| # | Tình huống | Mong đợi |
|---|---|---|
| T1 | Hỏi câu không có tư liệu (vd "Theo tiên sinh, người quân tử nên giữ tấm lòng thế nào giữa thời loạn?") | "Đang vẽ tranh minh họa…", tranh hiện kèm nhãn "Tranh minh họa do AI vẽ — không phải tư liệu lịch sử" |
| T2 | Vẽ lỗi / trượt kiểm định | Không có tranh, không báo lỗi |
| T3 | Vẽ quá 3 tranh trong 10 phút | Dòng báo "Tranh AI tạm nghỉ, khoảng N phút nữa mới vẽ tiếp." |
| T4 | Tranh của lượt cũ đã mất (khởi động lại service rồi mở lại lịch sử) | Dưới lời đáp có dòng "Tranh vẽ cho lượt này không còn trên máy chủ.", không khung ảnh vỡ, không lỗi 404 trong Console |

## 5. Mất mạng

| # | Tình huống | Mong đợi |
|---|---|---|
| M1 | Chuyển Offline khi đang ở màn chat | Dòng trên ô nhập "Máy bạn đang mất mạng…", nút Gửi khóa, chữ đang gõ giữ nguyên |
| M2 | Bật mạng lại | Dòng báo tự mất, gửi được |
| M3 | Gửi lúc mất mạng (đổi Offline đúng lúc bấm) | Hộp báo "Máy bạn đang mất mạng. Có mạng lại thì bấm Gửi lại." |

## 6. Máy chủ khởi động lại / đang ngủ

| # | Tình huống | Mong đợi |
|---|---|---|
| S1 | Restart service rồi gửi câu hỏi ngay | Hộp báo "Máy chủ đang khởi động lại, thường mất chừng một phút (đã chờ N giây)…", nút Gửi lại khóa; trang tự hỏi `/api/health` mỗi 3 giây |
| S2 | Máy chủ dậy xong | Hộp báo đổi thành "Máy chủ đã sẵn sàng. Bấm Gửi lại để hỏi lại câu này.", Gửi lại chạy được |
| S3 | Mở trang github.io khi máy chủ đang ngủ | Màn chờ cổ phong "Máy chủ đang thức dậy…" có số giây, tự vào app khi sẵn sàng, tổng ≤ 90 giây |
| S4 | Mở trang github.io khi máy chủ đang thức | Vào app trong 5 giây |
| S5 | Máy chủ quá 90 giây chưa dậy | Lời báo "Máy chủ khởi động lâu hơn thường lệ…" và nút "Vào thẳng", trang vẫn chờ tiếp |

## 7. Bước 18+ và thông báo dữ liệu

| # | Tình huống | Mong đợi |
|---|---|---|
| X1 | Lần đầu vào màn chat | Tờ thiếp "Đôi lời trước khi trò chuyện"; không gõ, không bấm được phía sau; Tab chỉ đi trong tờ thiếp; Esc không đóng |
| X2 | Bấm "Quay về" | Về trang chủ, lần sau vào chat vẫn hỏi |
| X3 | Bấm "Tôi đủ 18 tuổi, vào trò chuyện" | Vào chat; tải lại / mở nhân vật khác không hỏi lại |
| X4 | Bấm "Về dữ liệu trò chuyện" (thanh trên màn chat, chân trang chủ) | Mở lại tờ thiếp với nút "Đã hiểu", Esc đóng được |

## Mức giới hạn mặc định

| Luồng | Mỗi phiên | Mỗi IP |
|---|---|---|
| Chat | 6/phút, 60/giờ | 40/phút, 400/giờ |
| Đạo diễn | 8/phút, 80/giờ | 60/phút |
| `/api/painting` | 3/10 phút, 8/giờ | 10/10 phút |

Phiên = cookie `dvhk_sid` cấp khi xác nhận 18+. Một trình duyệt khác (phiên khác) vẫn dùng bình thường, trừ khi chung IP và đã vượt mức theo IP.
