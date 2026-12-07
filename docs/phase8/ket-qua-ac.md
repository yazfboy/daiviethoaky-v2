# Phase 8: kết quả tự kiểm (07/12/2026)

Đo trên bản build production ở máy, trước khi đưa lên Render. AC10 làm sau khi deploy.

| AC | Kết quả | Bằng chứng |
|---|---|---|
| AC1 | Đạt | 0 request tới YouTube, không còn công tắc; lượt cũ có video hiện thẻ "Mở trên YouTube từ 01:05" (`&t=65s`), không iframe; nhánh `video-luu` có đủ code, đã ở origin |
| AC2 | Đạt | Ra sa bàn 938 giai đoạn 3/5, đủ chú giải, "Sơ đồ gần đúng", nguồn; Trước/Sau đổi đúng |
| AC3 | Đạt | 4 trận, 21 giai đoạn, cả khung minh họa lẫn xem lớn, không lỗi console; 4 tài liệu đã duyệt |
| AC4 | Đạt | 43/43 câu đúng trận và giai đoạn, 0 sai trận (`eval/dao-dien/ket-qua-sa-ban.md`) |
| AC5 | Đạt, có lưu ý về tranh | Ảnh 32/32; quyết định vẽ 16/16. Xem mục "Tranh" |
| AC6 | Đạt | Đáp án đạo diễn bị giữ 6 giây, câu sau đã gửi: sa bàn vẫn gắn lượt cũ; tải lại, bấm "Có tư liệu" mở đúng 1427 giai đoạn 3/5 |
| AC7 | Đạt | 17 lần đổi giai đoạn: khung ở 120 ms và sau 2,5 s trùng nhau |
| AC8 | Đạt | 375 px: không tràn ngang, sa bàn hết ở 377 px, ô nhập từ 758 px, nút cao 44 px; tương phản chữ đạt AA ở mọi màn đã đo |
| AC9 | Đạt | Lighthouse mobile 5 lần: Performance 91–92, Accessibility 100. Chữ đầu: Phase 7 0,71 s, Phase 8 0,77 s, chênh 0,05 s (`eval/do-chu-dau-hai-ban.md`) |
| AC-Reg | Đạt ở lần chạy thứ hai | `npm test` 155/155, kiểm kiểu sạch. Nhập vai: xem mục dưới |

## Số lượt gọi AI (AC5)

Đạo diễn vẫn gọi một lần mỗi lượt, sa bàn nằm trong chính lượt đó. Lần gọi thêm khi quá 1,5 s có từ Phase 3: cùng một lần đo, số lượt đạo diễn quá 1,5 s là 14/40 ở Phase 7 và 16/40 ở Phase 8.

## Tranh

Chạy bộ tranh 3 lần mỗi bản trong cùng ngày. Trên 11 câu vẽ chung: Phase 7 ra 23/33 tranh, Phase 8 ra 22/33.
Tranh vi phạm điều cấm lọt qua bước kiểm: Phase 7 0 tranh ở cả 3 lần; Phase 8 là 0, 1, 1 (cờ có chữ Hán; mái nhà cong lẫn nước khác), nên 2 trong 3 lần ghi CHƯA ĐẠT.
Luật viết đề bài vẽ và chuỗi vẽ, kiểm tranh không đổi. Số mẫu nhỏ, chưa kết luận được là ngẫu nhiên hay do prompt đạo diễn dài hơn.
`eval/dao-dien/ket-qua-tranh.md` là lần đầu (cùng lượt chạy với bộ ảnh và bộ sa bàn); các lần sau ở `eval-tranh-them-*.md`, đối chứng ở `eval-tranh-doi-chung-phase7-*.md`.

## Nhập vai

Lần 1: 60/61, trượt thd-04 (câu cốt lõi) vì model dùng từ "xã hội" (`eval-nhap-vai-lan1.md`). Lần 2: 61/61. Hỏi riêng thd-04 thêm 6 lần: đạt cả 6. Prompt nhập vai và đường chat không đổi so với Phase 7.
QA lần 1: 59/61, trượt nq-04 (lỡ gọi người hỏi là "ngài") và qt-02 (quên niên hiệu), xem `eval-nhap-vai-qa-lan1.md`. Hỏi lại mỗi câu 12 lần: đạt cả 24.
Chủ dự án duyệt đổi cách chấm: câu cốt lõi trượt thì hỏi lại 2 lần, đạt cả hai mới tính là đạt, báo cáo vẫn ghi câu từng trượt. Sau khi đổi, chạy trọn bộ 2 lần liên tiếp: 61/61 cả hai, không câu nào phải hỏi lại.

## Sửa trong bước này

- Đạo diễn có lúc chọn ảnh hoặc tranh thay sa bàn (2/43 câu). Đã tách gợi ý ảnh và sa bàn, cho chọn sa bàn trước khi viết lý do; đo riêng từng model (chính, dự phòng) đều 43/43 và 32/32.
- Gợi ý "Chọn khi" của 938 giai đoạn 1: "Kiều Công Tiễn" thành "Kiều Công Tiễn cầu cứu Nam Hán", để câu hỏi về việc đánh thành Đại La vẫn ra tranh.
- Giảm chuyển động: bỏ nốt phần ký hiệu quân mờ dần 0,35 giây.
