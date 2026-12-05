# UI review cuối Phase 6

Ngày rà: 2026-12-05. Bản rà là bản build production (`npm run build && npm start`, cổng 3000, đã bật nén gzip theo duyệt của chủ dự án). Đối chiếu với bản rà đầu phase ở `ui-review-truoc.md`.

Cách rà:

- Mở bằng Chromium trong khung trình duyệt của Claude Code ở 375×812, 768×1024, 1280×800 và 1920×1080.
- Chrome headless (puppeteer đi kèm Lighthouse 12) để chạy axe, giả lập giảm chuyển động và hạ CPU 4 lần.
- Gửi một câu hỏi thật cho Trần Hưng Đạo để xem trạng thái chờ, minh họa hiện ra, dòng nguồn, rồi tải lại trang để xem lịch sử mở lại.
- Số đo chi tiết nằm ở `do-luong.md`.

Chưa xem được: máy không cài Firefox. Phần ô nhập tự giãn khi trình duyệt không hỗ trợ `field-sizing` đã được thử bằng cách tắt `field-sizing` và cho `CSS.supports` trả về false trong Chrome. Vẫn cần QA mở Firefox thật để xác nhận.

## Màn hình dùng để làm gì

- **Màn chọn nhân vật:** người dùng 18+ chọn một trong bốn danh nhân. Việc chính: bấm vào một người để vào trò chuyện.
- **Màn chat:** hỏi, đọc lời thoại chạy dần, xem minh họa kèm nguồn. Việc chính: gõ câu hỏi và đọc câu trả lời.

## Mười sáu điểm của bản rà đầu, giờ ra sao

| # | Điểm cũ | Bây giờ |
|---|---|---|
| 1 | Chữ phụ `#8a7356` không đạt AA | Đổi thành `#6b563d`, `cream-muted` lên `#cdbb9c`. Đo 48 cặp màu, cặp thấp nhất 4,66:1 (bảng dưới). axe không báo lỗi tương phản nào trên cả hai màn. Không còn chữ dưới 12px (quét toàn trang ở 375px). |
| 2 | Vùng bấm 22–28px | Mọi nút, link, công tắc ở màn chat 375px cao 44px. Dấu "Có tư liệu" cao 28px nhưng có vùng bấm nới thêm 10px trên dưới (48px). |
| 3 | Viền focus lộn xộn | Một kiểu chung: vòng 2px, cách 2px; màu son trên nền giấy, vàng quỳ trên nền then. Tấm nhân vật hiện viền vàng quỳ quanh cả tấm khi link bên trong được focus bằng phím. |
| 4 | Màn chat 375px tốn chỗ trước lời thoại | Thông báo AI bản gọn và công tắc video nằm chung một dải; dải minh họa trống chỉ còn một dòng. |
| 5 | Firefox không tự giãn ô nhập | Thêm phần đo `scrollHeight` khi không có `field-sizing`. Thử giả lập: trống 44px, bốn dòng 110px, mười dòng chạm trần 144px, xóa hết về 44px, câu dài tự xuống dòng 110px. |
| 6 | Dòng chữ in hoa giãn chữ trên tiêu đề | Bỏ |
| 7 | Tiêu đề + 4 thẻ giống nhau | Bốn người thành bốn tấm bình phong sơn mài đứng nghiêng, mỗi tấm một màu (then, son, gian, gỉ đồng), một hình vẽ riêng (cọc, cuộn hịch, cành thông, cành đào), một dạng ấn riêng. Tấm mở ra lần lượt khi vào trang; rê chuột hay focus thì tấm đó đứng thẳng và nhô lên. Nền là mặt trống đồng tự vẽ, quay chậm. |
| 8 | Nhãn "Sắp ra mắt", "Xin hẹn dịp sau" | Bỏ. Trang nhân vật chưa mở viết lại: "Phần trò chuyện với {tên} chưa làm xong." |
| 9 | Cormorant Garamond, Noto Serif | Tiêu đề: Hina Mincho (nét khắc, có đủ dấu tiếng Việt, tự host 3 tệp woff2 tổng 52 KB). Chữ thường: Literata. |
| 10 | Ký tự trang trí làm icon (❖ ❀ → ←) | Bỏ hết. Dấu quay lại và sao trống là SVG vẽ riêng. |
| 11 | Thanh đầu kính mờ | Nền then đặc, viền đồng mảnh (thanh sơn mài). |
| 12 | Chuỗi nối bằng dấu chấm giữa | Viết thành câu: "Ảnh của X, giấy phép Y, lưu tại Wikimedia Commons." |
| 13 | Câu hoa mỹ, sáo | Viết lại toàn bộ bằng skill humanizer. Bảng trước/sau ở `bang-chu-truoc-sau.md`. |
| 14 | Chờ kiểu chatbot, minh họa cắt cảnh | Sao 14 cánh của mặt trống xoay, hai vòng vân lan ra. Minh họa hiện ra bằng hiệu ứng mở cuộn từ trên xuống (máy tính) hoặc kéo ngang (điện thoại); đổi minh họa thì cái cũ mờ đi. |
| 15 | Hộp minh họa trống chỉ có "❀" | Hình vẽ riêng của nhân vật, tên trận và năm, một câu nói khung này sẽ hiện gì. |
| 16 | Bốn ấn giống nhau | Bốn dạng: ấn vuông, ấn viền kép, ấn tròn, ấn dọc. |

## Danh sách "tránh" của PLAN.md

| Mục tránh | Kết quả |
|---|---|
| Gradient tím–xanh | Không có. Bảng màu chỉ có then, son, đồng, giấy dó, gỉ đồng. Quét mã: không có purple, violet, indigo, from-blue trong giao diện. |
| Font mặc định | Không dùng Inter hay font hệ thống. Hina Mincho và Literata, font dự phòng là Georgia. |
| Emoji làm icon | Không còn ký tự nào trong số ❖ ❀ → ← ✦ ★ trong chữ giao diện (quét `src`, chỉ còn mũi tên trong chú thích code). |
| Thẻ kính mờ | Không còn `backdrop-blur` hay `backdrop-filter`. |
| Bố cục "hero + N thẻ" | Thay bằng bình phong bốn tấm đứng nghiêng trên nền trống đồng; ở 1280px trở lên chữ nằm cột trái, bình phong cột phải. |
| Dòng chữ nhỏ in hoa giãn chữ trên tiêu đề | Không còn `uppercase` hay `tracking-widest` trong giao diện. |
| Câu chữ sáo rỗng | Đã viết lại. Không còn "Sắp ra mắt", "hẹn dịp sau", "Đang ngẫm nghĩ". |

Không còn mục nào trong danh sách "tránh".

## Tìm thêm và đã sửa trong lượt rà cuối

| Ở đâu | Vấn đề | Đã sửa |
|---|---|---|
| Màn chat, dải thông báo AI và dải minh họa | Hai dải dùng nền giấy trong suốt một phần, nền giấy thật nằm ở lớp trống đồng phía sau. Trình kiểm tra tương phản (và mọi chỗ lớp trống chưa vẽ, như khi cuộn quá đà) thấy nền gốc `html` màu then nên báo 1,54:1 đến 3,64:1 | `html` đổi sang màu giấy khi đang ở màn chat. axe: 0 lỗi; Lighthouse Accessibility màn chat từ 95 lên 100 |
| Giảm chuyển động | Lớp phủ tối góc trái của nền vẫn mờ dần 0,45 giây khi đổi trang | Thêm vào khối tắt chuyển tiếp. Giả lập lại: không còn chuyển động nào chạy khi đổi trang |
| Intro | Bấm khi intro đang chạy có thể lọt xuống tấm nhân vật bên dưới | Cú bấm bỏ qua intro bị chặn ở pha bắt sự kiện. Thử lại: bấm giữa intro thì intro tắt, trang vẫn ở `/` |
| Màn chat, gõ phím khi lịch sử dài | Ở CPU chậm 4 lần, mỗi phím gõ tốn 50–185 ms (1280px), chữ hiện trễ thấy rõ | Bong bóng và khung minh họa dùng `memo`, vùng lời thoại `contain: strict`. Gõ lại: không còn tác vụ dài nào |
| Trang 404 (QA báo lần 1, ngoài AC) | Đường dẫn nhân vật sai ra trang 404 mặc định của Next.js, không có lối về | Thêm `src/app/not-found.tsx`: nền giấy dó, sao trống, câu giải thích, nút "Về trang chọn nhân vật". Vẫn trả mã 404; axe 0 lỗi tương phản |
| Intro, ấn "Họa Ký" | Lúc ấn đang đóng xuống (mờ dần), trình kiểm tra đọc chữ trên ấn thành 1,05:1; 2/5 lần Lighthouse chạy nhanh báo lỗi | Chữ trên ấn vẽ bằng SVG như nét khắc (ấn là hình trang trí, cả intro `aria-hidden`). 10/10 lần sau đó: Accessibility 100 |

## Bảng tương phản (màu đã render)

Chữ trên trang chủ đo trên nền then, trên nét trống đậm nhất và trên đỉnh, đáy của từng tấm bình phong. Chữ ở màn chat đo trên giấy dó có vân trống mực.

| Cặp | Màu chữ / nền | Tỉ lệ |
|---|---|---|
| Tiêu đề vàng quỳ / then | `#e6c88a` / `#15100c` | 11,69:1 |
| Vàng quỳ / nét trống đậm nhất | `#e6c88a` / `#524227` | 6,00:1 |
| Câu dẫn cream / nét trống | `#efe4cc` / `#524227` | 7,68:1 |
| Câu phụ cream-muted / nét trống | `#cdbb9c` / `#524227` | 5,16:1 |
| Tấm son: cream-muted / đỉnh tấm | `#cdbb9c` / `#7a3222` | 4,85:1 |
| Tấm gỉ đồng: cream-muted / đỉnh tấm (thấp nhất) | `#cdbb9c` / `#395043` | 4,66:1 |
| Lời thoại ink / giấy dó + vân trống | `#23180f` / `#e2d8c6` | 12,30:1 |
| Chữ phụ ink-faint / giấy dó + vân trống | `#6b563d` / `#e2d8c6` | 4,92:1 |
| Thông báo AI ink-soft / dải paper-deep | `#57412c` / `#ebe0c6` | 7,28:1 |
| Tên nhân vật cinnabar / giấy dó | `#9b2c1f` / `#e2d8c6` | 5,36:1 |
| Nhãn tranh AI cinnabar / khung cuộn | `#9b2c1f` / `#f8f2e4` | 6,78:1 |
| Dòng nguồn ảnh ink-faint / khung cuộn | `#6b563d` / `#f8f2e4` | 6,22:1 |
| Gợi ý phím ink-faint / scroll | `#6b563d` / `#fbf6ea` | 6,44:1 |
| Nút Gửi scroll / cinnabar | `#fbf6ea` / `#9b2c1f` | 7,02:1 |
| Ấn seal-ink / seal | `#f6e9d4` / `#a8321f` | 5,58:1 |
| Placeholder ink-faint / ô nhập | `#6b563d` / `#f4ecdb` | 5,91:1 |

Bảng đủ 48 cặp được tạo bằng script đo màu; tất cả đạt AA cho chữ thường (≥ 4,5:1).

## Còn lại (có thì tốt, không chặn)

- Chuyển từ trang chủ sang màn chat khi hạ CPU 4 lần: lúc thay trang có một tác vụ 250–300 ms (React dựng màn chat), tương đương khoảng 70 ms ở máy thường. Lúc đó trang cũ đã mờ hết, trống vẫn quay mượt vì chạy trên compositor, nên người dùng thấy một nhịp dừng ngắn trước khi màn chat hiện, không thấy giật hình.
- 768px: cột minh họa vẫn rộng 320px, cột lời thoại còn khoảng 380px.
- `role="log"` + `aria-live="polite"` vẫn bọc cả luồng chữ đang chạy (điểm cũ, nằm ở phần logic màn chat nên không động tới trong phase này).
- Lighthouse Performance trên máy rảnh: trang chủ 92, màn chat 91 (trung vị 5 lần). Khi máy đang bận việc khác thì có lần rơi xuống 64–76. Nên đo trên máy rảnh, lấy trung vị 5 lần (xem `do-luong.md`).

## Đang làm tốt

- Mỗi màn có một việc chính rõ ràng; nền trống và intro không cản việc đó: intro tối đa 3,2 giây, bấm hay gõ phím là tắt, chỉ chạy lần đầu trong phiên.
- Không có thanh cuộn ngang ở 375, 768, 1280, 1920px trên cả hai màn.
- Nhãn tranh AI, thông báo AI và dòng nguồn vẫn đọc rõ (đều trên 5:1).
