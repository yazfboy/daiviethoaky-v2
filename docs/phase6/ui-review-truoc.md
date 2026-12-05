# UI review lúc đầu Phase 6 (giao diện bản Phase 5, commit `ab37a3e`)

Ngày rà: 2026-12-05. Cách rà: chạy `npm run dev`, mở bằng Chromium trong khung trình duyệt của Claude Code ở 375×812, 768×1024, 1280×800, 1440×900 và 1920×1080. Độ tương phản đo bằng script trên màu đã render (màu chữ trộn với nền thật của phần tử). Gửi 1 câu hỏi thật cho Trần Hưng Đạo ("Ngài kể trận Bạch Đằng năm 1288…") để xem trạng thái chờ và ảnh minh họa.

Chưa xem được trong lượt này: trạng thái video, tranh AI, báo lỗi; chưa mở bằng Firefox.

## Màn hình dùng để làm gì

- **Màn chọn nhân vật:** người dùng 18+ chọn một trong bốn danh nhân. Việc chính: bấm vào một người để vào trò chuyện.
- **Màn chat:** hỏi, đọc lời thoại chạy dần, xem minh họa kèm nguồn. Việc chính: gõ câu hỏi và đọc câu trả lời.

## Phải sửa

| # | Ở đâu | Vấn đề | Cách sửa |
|---|---|---|---|
| 1 | Toàn app, mọi chữ dùng `text-ink-faint` (#8a7356) | Không đạt WCAG AA (đo được): dòng "HỒI ỨC SỬ VIỆT" 12px **3,03:1**; năm sinh "898 – 944" 14px **4,17:1**; tên hiệu trên thanh đầu "Hưng Đạo Vương" 12px **4,09:1**; **dòng nguồn ảnh** "Ảnh: … · Wikimedia Commons" 12px **4,02:1**; nhãn "Bạn" 12px **3,76:1**; chữ ở vùng minh họa trống 14px **4,02:1**; gợi ý "Enter để gửi…" 11px **4,13:1** | Đậm màu chữ phụ lên khoảng #6b563d (5,1–6,4:1 trên các nền giấy hiện có), bỏ cỡ 11px |
| 2 | Công tắc video (cao 22px), nút "Có tư liệu" (22px), link quay lại (28px) | Vùng bấm nhỏ hơn mức tối thiểu 24×24 của WCAG 2.2, khó bấm trên điện thoại | Nới vùng bấm lên ≥ 44px trên màn cảm ứng (giữ hình nhỏ, nới padding) |
| 3 | Link, nút, ô nhập | Viền focus không thống nhất: link/nút dùng viền mặc định của trình duyệt (mảnh, màu cam), ô nhập và nút Gửi tắt hẳn outline, chỉ đổi nhẹ màu viền | Một kiểu focus chung: vòng 2px màu son, cách 2px |
| 4 | Màn chat 375px | Thanh đầu + dòng thông báo AI (2 dòng) + công tắc + dải minh họa chiếm gần 1/4 chiều cao trước lời thoại đầu tiên | Gom thông báo AI và công tắc thành một dòng gọn, thu dải minh họa |
| 5 | Ô nhập (`field-sizing-content`) | Firefox chưa hỗ trợ `field-sizing` nên ô nhập sẽ không tự giãn (suy từ code, chưa mở Firefox để xác nhận) | Thêm phần tự giãn bằng JS khi trình duyệt không hỗ trợ |

## Nên sửa (dấu hiệu "web AI làm", đối chiếu danh sách "tránh" trong `PLAN.md`)

| # | Ở đâu | Dấu hiệu | Hướng sửa |
|---|---|---|---|
| 6 | Trang chủ, trên tiêu đề | Dòng chữ nhỏ in hoa giãn chữ "Hồi ức sử Việt" (**có trong danh sách tránh**) | Bỏ |
| 7 | Trang chủ | Bố cục "tiêu đề + 4 thẻ giống hệt nhau" đặt giữa trang (**tránh**): cùng khung, cùng bo góc, cùng bóng, cùng hiệu ứng nhấc lên khi rê chuột. Ở 1920px cả cụm co lại ở giữa (~60% bề ngang, chữ thẻ 15px), ở 1280/1440px nửa dưới trống trơn; ở 375px bốn thẻ xếp dọc, phải cuộn mới thấy người thứ ba | Trình bày bốn người thành một vật thể có chủ đích, mỗi người một chất riêng |
| 8 | `src/app/page.tsx`, trang chat của nhân vật chưa mở | Nhãn bo tròn "Sắp ra mắt", câu "Xin hẹn dịp sau" (**tránh**; hiện không hiện vì cả 4 người đã mở, nhưng code vẫn còn) | Bỏ nhãn bo tròn, viết lại câu |
| 9 | Toàn app | Font: Cormorant Garamond (rất hay gặp ở web do AI dựng) cho tiêu đề; Noto Serif cho chữ thường, đây là font serif hệ thống của Android (**tránh font mặc định**) | Đổi font tiêu đề có chất thư pháp/khắc, đổi font chữ thường |
| 10 | Dòng thông báo AI, vùng minh họa trống, nút | Ký tự trang trí làm icon: "❖", "❀"; mũi tên chữ "→" gắn đuôi "Vào trò chuyện →", "←" ở link quay lại (**tránh emoji làm icon**) | Bỏ ký tự; nếu cần icon thì vẽ SVG riêng |
| 11 | Thanh đầu màn chat | Nền kính mờ `bg-scroll/80 backdrop-blur-sm` (**tránh thẻ kính mờ**); thêm nữa, kính mờ phủ lên nền chuyển động sẽ phải tính lại mỗi khung hình, dễ giật trên máy yếu | Nền đặc |
| 12 | Dòng nguồn ảnh/video, gợi ý phím | Chuỗi nối bằng dấu chấm giữa: "Ảnh: X · Phạm vi công cộng · Wikimedia Commons", "Enter để gửi · Shift + Enter…" | Viết thành câu: "Ảnh của X, giấy phép…, lưu tại Wikimedia Commons" |
| 13 | Câu chữ | Câu hoa mỹ, sáo: "Chọn một bậc danh nhân để ngồi xuống cùng đàm đạo chuyện non sông." (ở 1280/1440px còn rớt một chữ "sông." xuống dòng); "Vùng minh họa" (gọi tên khu vực theo cách người làm web nghĩ); "Tư liệu minh họa sẽ hiện ở đây khi có." | Viết lại bằng lời thường, nói đúng việc (dùng skill humanizer) |
| 14 | Trạng thái chờ | "Đang ngẫm nghĩ" + ba chấm nhún, "Đang tìm tư liệu" + ba chấm: kiểu chờ chung của mọi chatbot; minh họa hiện ra là cắt cảnh, không có chuyển tiếp | Chuyển động riêng của app (gợi vân trống lan ra), hiệu ứng khi minh họa vào và khi đổi |
| 15 | Vùng minh họa trống (máy tính) | Hộp lớn rỗng chiếm ~30% bề ngang trước câu hỏi đầu, chỉ có "❀" | Cho vùng này một trạng thái đầu có nội dung |
| 16 | Ấn triện | Cả 4 người cùng một ấn đỏ giống nhau, chỉ đổi chữ | Cho mỗi người một nét riêng |

## Có thì tốt

- 768px: cột minh họa rộng 320px làm cột lời thoại còn ~380px, mỗi dòng chỉ ~30 chữ.
- Khung nguồn ảnh ở máy tính là vùng cuộn riêng cao 45%, chữ 12px.
- `role="log"` + `aria-live="polite"` bọc cả luồng chữ đang chạy: trình đọc màn hình có thể đọc lặp từng đoạn.

## Đang làm tốt

- Mỗi màn có một việc chính rõ ràng; lời thoại trong bong bóng đạt 15:1; tiếng Việt hiện đủ dấu ở mọi chỗ đã xem.
- Enter/Shift+Enter có chặn khi bộ gõ đang ghép chữ; nhãn tranh AI, nhãn loại ảnh và nguồn đều có mặt; các chuyển động CSS cũ đã tắt khi bật giảm chuyển động.
