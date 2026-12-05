# Số đo Phase 6

Đo ngày 2026-12-05 trên máy dev (Windows 11), bản build production `npm run build && npm start`.

## Lighthouse mobile (AC5)

Lighthouse 12, `--form-factor=mobile`, Chrome headless, giả lập mạng và CPU mặc định của Lighthouse. Mỗi lần chạy là một phiên mới, nên intro luôn chạy trong lúc đo. Lighthouse cho kết quả dao động giữa các lần nên mỗi trang chạy 5 lần, lấy trung vị.

Lượt chạy chốt (bản build cuối, không chạy việc gì khác trên máy trong lúc đo):

| Trang | Performance 5 lần | Trung vị | Accessibility | LCP (giả lập) | TBT | CLS |
|---|---|---|---|---|---|---|
| Trang chủ `/` | 93, 92, 91, 93, 91 | **92** | 100 (cả 5) | 3,2–3,3 s | 50–110 ms | 0 |
| Màn chat `/tro-chuyen/tran-hung-dao` | 91, 89, 91, 89, 91 | **91** | 100 (cả 5) | 3,3–3,4 s | 60–160 ms | 0 |

Sau khi sửa độ trễ gõ phím ở màn chat (mục dưới), chạy lại 3 lần mỗi trang: trang chủ 92, 92, 92; màn chat 88, 90, 91; Accessibility 100 cả 6 lần.

Phase 5 gốc (`ab37a3e`), cùng cách đo: trang chủ 68, màn chat 69.

Nếu trong lúc đo máy đang làm việc khác (build, xóa thư mục, mở trình duyệt khác), điểm dao động nhiều hơn: một lượt đo như vậy được trang chủ 88, 87, 76, 90, 86 và màn chat 80, 64, 80, 83, 70. Nên đo trên máy rảnh và lấy trung vị 5 lần.

Vì sao bật nén gzip (`compress: true` trong `next.config.ts`, chủ dự án duyệt ngày 2026-12-05): khi tắt nén, Lighthouse tính LCP giả lập 5,6–6,0 giây vì phải tải JS chưa nén, điểm chỉ còn 72–77 (3 lần mỗi trang: trang chủ 77, 72, 76; chat 74, 72, 75). Phase 5 gốc (`ab37a3e`, tắt nén) được 68 cả hai trang. Luồng chữ `/api/chat` không bị nén vì route gửi `Cache-Control: no-cache, no-transform`. Đã kiểm bằng curl: HTML trả về `Content-Encoding: gzip`, còn `/api/chat` trả `200`, `application/x-ndjson`, không có `Content-Encoding`.

Khi điểm rơi xuống khoảng 70 là do một tác vụ dài không gắn với script nào, khoảng 1 giây sau khi tải. Trong trace, tác vụ đó chỉ có sự kiện vẽ khung hình. Lần lặp lại ngay sau thường trở lại trên 85.

## Accessibility (AC5, AC7)

- Lighthouse Accessibility: trang chủ 100, màn chat 100 (cả 5 lần). Lighthouse chạy phiên mới nên intro đang chạy lúc kiểm tra; chữ trên ấn "Họa Ký" của intro vẽ bằng SVG nên lúc ấn đang mờ dần không bị tính là chữ thiếu tương phản (trước khi sửa, 2/5 lần chạy nhanh báo lỗi ở đúng chỗ này).
- axe-core (bản đi kèm Lighthouse) chạy riêng trong Chrome headless, quy tắc `color-contrast`, ở 412×823: trang chủ 0 lỗi, màn chat Trần Hưng Đạo 0 lỗi, màn chat Ngô Quyền 0 lỗi.
- Bảng 48 cặp màu đo trên màu đã render: thấp nhất 4,66:1 (xem `ui-review-sau.md`).

## Hạ CPU 4 lần (AC5, không giật)

Chrome headless, `Emulation.setCPUThrottlingRate 4`. Đo khoảng cách giữa các khung `requestAnimationFrame` trên luồng chính.

| Đoạn | 412×823: p50 / p95 / lớn nhất | 1280×800: p50 / p95 / lớn nhất |
|---|---|---|
| Trang chủ đứng yên, trống quay | 17 / 17 / 17 ms | 17 / 17 / 67 ms |
| Màn chat đứng yên | 17 / 17 / 17 ms | 17 / 17 / 133 ms |
| Trang chủ sang màn chat | 17 / 50 / 283 ms | 17 / 83 / 317 ms |
| Màn chat về trang chủ | 17 / 17 / 100 ms | 17 / 33 / 183 ms |
| Rê chuột lên tấm nhân vật | 17 / 17 / 133 ms | 17 / 17 / 50 ms |
| Tải trang chủ + intro (4,5 s đầu) | 17 / 34 / 117 ms | 17 / 33 / 117 ms |

Gõ và cuộn ở màn chat (đúng thao tác AC5 nêu), lịch sử sẵn 24 lượt dài, gõ một câu 110 ký tự, mỗi phím cách nhau 60 ms, rồi lăn chuột 12 nấc lên xuống:

| Thao tác | Trước khi sửa: p95 / lớn nhất / số tác vụ dài | Sau khi sửa |
|---|---|---|
| Gõ, 1280×800 | 133 / 200 ms / 140 tác vụ dài (50–185 ms) | 17 / 133 ms / 0 |
| Gõ, 412×823 | 33 / 100 ms / 6 | 17 / 83 ms / 1 (96 ms) |
| Cuộn, 1280×800 | 33 / 50 ms / 0 | 33 / 34 ms / 0 |
| Cuộn, 412×823 | 17 / 33 ms / 0 | 17 / 17 ms / 0 |

Nguyên nhân: mỗi phím gõ làm màn chat render lại mọi bong bóng, và ô nhập tự giãn khiến trình duyệt tính lại bố cục cả lịch sử dài (trace: phần lớn thời gian nằm ở `Layout` trong lúc chèn chữ). Cách sửa, chỉ ở phần giao diện: bong bóng lời thoại và khung minh họa dùng `memo`, hàm "Có tư liệu" ổn định qua các lần render, vùng lời thoại có `contain: strict` (kích thước của nó do khung cha quyết định nên không cần đo lại nội dung). Đã kiểm lại ở 375, 768, 1280, 1920 px: vùng lời thoại vẫn lấp đầy chỗ trống, vẫn tự cuộn xuống cuối, không đè lên ô nhập, không tràn ngang.

Nền trống và intro chạy bằng `transform`, `opacity` trên lớp riêng nên vẫn mượt khi luồng chính bận. Khoảng dừng lớn nhất (khoảng 300 ms khi CPU chậm 4 lần) rơi vào lúc React dựng màn chat, sau khi trang cũ đã mờ hết.

## Giảm chuyển động (AC3)

Chrome headless với `prefers-reduced-motion: reduce`:

- Ngay lúc `DOMContentLoaded`: `data-intro="done"`, lớp intro `display: none`, trống không có animation, không có chuyển động nào đang chạy.
- Bấm tấm Trần Hưng Đạo: đổi URL sau 138–180 ms (thời gian nạp trang, không có hiệu ứng thoát). 0,3 giây sau không còn chuyển động nào đang chạy. Quay về trang chủ cũng vậy.

## Ô nhập tự giãn (AC9)

- Chrome (dùng `field-sizing: content`): trống 44 px, bốn dòng 110 px, xóa hết về 44 px. Trần 144 px.
- Giả lập trình duyệt không hỗ trợ `field-sizing` (Chrome với `field-sizing: fixed` và `CSS.supports` trả về false, giống Firefox): trống 44 px, bốn dòng 110 px, mười dòng 144 px, xóa hết 44 px, câu dài tự xuống dòng 110 px.
- Firefox thật: máy không cài, QA cần kiểm.

## Tràn ngang (AC9)

`scrollWidth` bằng bề ngang màn hình ở 375, 768, 1280, 1920 px trên cả trang chủ và màn chat.

## Thời gian ra chữ đầu (AC6)

`npm run do:chu-dau` (10 vòng mỗi câu, 4 câu, tắt và bật AI Đạo diễn). Phase 6 chạy cổng 3000, Phase 5 (`ab37a3e`, build riêng trong một worktree) chạy cổng 3001, chạy nối tiếp nhau trên cùng máy, cùng khóa AI. Bảng đầy đủ: `do-chu-dau-phase6.md`, `do-chu-dau-phase5-ab37a3e.md`.

| Câu | Phase 5 tắt / bật | Phase 6 tắt / bật |
|---|---|---|
| Trần Hưng Đạo, Bạch Đằng 1288 | 3,32 / 2,89 s | 3,00 / 3,42 s |
| Quang Trung, Ngọc Hồi – Đống Đa | 3,90 / 3,19 s | 3,44 / 3,64 s |
| Nguyễn Trãi, Bình Ngô đại cáo | 3,72 / 3,38 s | 2,29 / 2,36 s |
| Ngô Quyền, Bạch Đằng 938 | 0,90 / 0,92 s | 0,90 / 0,87 s |
| **Trung vị chung** | **3,42 / 2,94 s** | **2,68 / 2,83 s** |

Phase 6 không chậm hơn Phase 5 (tắt nhanh hơn 0,74 s, bật nhanh hơn 0,11 s). Hôm đo, dịch vụ AI trả lời chậm hơn thường lệ (các lần đo trước khoảng 0,8–1 s) và dao động lớn giữa các câu, nên chênh lệch giữa hai bản chủ yếu là nhiễu từ phía dịch vụ AI. Phase 6 không đổi mã server nào trên đường đi của `/api/chat`. Thay đổi duy nhất phía server là bật nén, mà luồng chat thì không bị nén.

## Quay màn hình (AC10)

Thư mục `quay-man-hinh/`, WebP động (mở bằng Chrome, Edge hoặc Firefox), quay bằng Chrome headless trên bản build cuối, nhịp đúng thời gian thật (khoảng 25 khung/giây, khung cuối giữ thêm 1 giây).

| Tệp | Màn | Nội dung |
|---|---|---|
| `1-intro-trang-chu.webp` | 1280×800 | Lần đầu vào phiên: intro chạy hết rồi tự tắt, bình phong mở ra, rê chuột qua tấm Nguyễn Trãi rồi Quang Trung |
| `2-bo-qua-intro.webp` | 1280×800 | Bấm chuột ở giây thứ 0,9: intro tắt ngay, trang vẫn ở trang chủ |
| `3-chuyen-trang.webp` | 1280×800 | Đã xem intro trong phiên nên không chạy lại. Trang chủ sang màn chat Trần Hưng Đạo rồi quay về: trang mờ, trống đổi từ bản đồng sang bản mực |
| `4-giam-chuyen-dong.webp` | 1280×800 | Cùng thao tác với tệp 3 nhưng bật giảm chuyển động: không intro, trống đứng yên, đổi trang tức thì |
| `5-chat-minh-hoa.webp` | 1280×800 | Hỏi Ngô Quyền về Bạch Đằng 938: sao trống xoay khi chờ, "Đang tìm tư liệu", lời đáp chạy dần, ảnh tư liệu mở ra kèm dòng nguồn |
| `6-dien-thoai-intro.webp` | 375×812 | Intro và trang chủ trên điện thoại |
| `7-dien-thoai-chuyen-trang.webp` | 375×812 | Đổi trang hai chiều trên điện thoại |
| `8-dien-thoai-chat.webp` | 375×812 | Hỏi Ngô Quyền trên điện thoại: chờ, tìm tư liệu, lời đáp, dải ảnh tư liệu hiện ra |
