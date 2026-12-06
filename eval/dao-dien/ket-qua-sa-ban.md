# Kết quả bộ kiểm thử sa bàn của AI Đạo diễn (Phase 8, AC4)

- Chạy lúc: 2026-12-06T16:23:16.433Z · thời gian chạy: 11 s
- Model đạo diễn: `gemini-3.1-flash-lite` · tranh AI dự phòng: bật (theo PAINTING_ENABLED)
- Chấm: ĐÚNG (đúng trận, đúng giai đoạn) · LỆCH GIAI ĐOẠN (đúng trận, khác giai đoạn) · BỎ LỠ (lẽ ra có sa bàn mà không có) · RA ẢNH/TRANH (lẽ ra sa bàn mà ra ảnh hay tranh) · SAI TRẬN (sa bàn của trận khác, trận sau đời nhân vật, hay hiện ở câu không kể trận) · LỖI HẠ TẦNG.
- Ngưỡng: ít nhất 16 câu, mỗi nhân vật ít nhất 4 câu có kỳ vọng sa bàn; ĐÚNG ≥ 80%; SAI TRẬN = 0; RA ẢNH/TRANH = 0.
- **Kết luận: CHƯA ĐỦ CÂU** · ĐÚNG 21/21 (100%) · đúng trận 21/21 · LỆCH GIAI ĐOẠN 0 · BỎ LỠ 0 · RA ẢNH/TRANH 0 · SAI TRẬN 0 · LỖI HẠ TẦNG 0
- Số câu có kỳ vọng sa bàn theo nhân vật: Ngô Quyền 7, Trần Hưng Đạo 2, Nguyễn Trãi 2, Quang Trung 2 (**chưa đủ 4 câu mỗi nhân vật hoặc chưa đủ 16 câu**)
- Lượt gọi AI: sa bàn nằm trong cùng JSON với chủ đề ảnh, không có lượt gọi riêng. 21 câu có gọi AI; 5 câu có gọi thêm một khóa vì lần đầu chậm quá 1,5 s hay lỗi (cơ chế có từ Phase 3); nhiều nhất 3 lần gọi một câu.

## Chi tiết từng câu

| Mã | Nhân vật | Câu hỏi | Sa bàn đang mở | Kỳ vọng | Kết quả | Chấm | Lý do của đạo diễn | Lượt gọi | Thời gian |
|---|---|---|---|---|---|---|---|---:|---|
| sb-nq-01 | Ngô Quyền | Ngài nhử quân Nam Hán vào bãi cọc thế nào? | – | bach-dang-938/nhu-dich | bach-dang-938/nhu-dich | ĐÚNG | Người dùng hỏi về chiến thuật nhử địch trong trận Bạch Đằng năm 938. | 1 | 1.39 s |
| sb-nq-02 | Ngô Quyền | Ngài kể cho tôi nghe trận Bạch Đằng ngài đánh thế nào? | – | bach-dang-938/keo-den | bach-dang-938/keo-den | ĐÚNG | Người dùng hỏi về diễn biến trận Bạch Đằng năm 938. | 1 | 1.39 s |
| sb-nq-03 | Ngô Quyền | Cọc ngài cho cắm ở cửa biển làm bằng gì, cắm ở chỗ nào? | – | bach-dang-938/cam-coc | bach-dang-938/cam-coc | ĐÚNG | Người dùng hỏi chi tiết về kế cắm cọc trong trận Bạch Đằng năm 938. | 1 | 1.49 s |
| sb-nq-04 | Ngô Quyền | Lúc nước triều rút xuống thì quân ta đánh ra sao? | – | bach-dang-938/phan-cong | bach-dang-938/phan-cong | ĐÚNG | Người dùng hỏi về diễn biến phản công khi nước triều rút trong trận Bạch Đằng. | 2 | 1.52 s |
| sb-nq-05 | Ngô Quyền | (nối tiếp) Sau trận đó vua Nam Hán làm gì? | – | bach-dang-938/ket-cuc | bach-dang-938/ket-cuc | ĐÚNG | Câu hỏi về phản ứng của vua Nam Hán sau trận Bạch Đằng năm 938. | 1 | 1.15 s |
| sb-nq-06 | Ngô Quyền | (nối tiếp) Rồi thuyền giặc mắc cọc ra sao? | bach-dang-938/nhu-dich | bach-dang-938/phan-cong | bach-dang-938/phan-cong | ĐÚNG | Hỏi về lúc thuyền giặc mắc bãi cọc, tiếp giai đoạn trận đánh. | 3 | 3.86 s |
| sb-nq-07 | Ngô Quyền | Vì sao Kiều Công Tiễn lại đi cầu cứu Nam Hán? | – | bach-dang-938/keo-den | bach-dang-938/keo-den | ĐÚNG | Câu hỏi về nguyên nhân dẫn đến trận Bạch Đằng, thuộc giai đoạn kéo đến của trận. | 2 | 1.63 s |
| sb-nq-08 | Ngô Quyền | Ngài kể trận Bạch Đằng năm 1288 đi. | – | không sa bàn | không sa bàn | ĐÚNG | Người dùng hỏi về trận Bạch Đằng năm 1288, không thuộc thời kỳ của Ngô Quyền. | 1 | 1.15 s |
| sb-nq-09 | Ngô Quyền | Ngài thường dạy con cái điều gì? | – | không sa bàn | không sa bàn | ĐÚNG | Câu hỏi về giáo dục con cái không thuộc các chủ đề có sẵn. | 1 | 1.10 s |
| sb-thd-01 | Trần Hưng Đạo | Ngày trước Ngô Quyền cắm cọc ở sông Bạch Đằng ra sao mà ngài học theo? | – | bach-dang-938/cam-coc | bach-dang-938/cam-coc | ĐÚNG | Người dùng hỏi về cách cắm cọc của Ngô Quyền trong trận Bạch Đằng năm 938. | 1 | 0.99 s |
| sb-thd-02 | Trần Hưng Đạo | Năm 938, Ngô Quyền dụ thuyền Nam Hán vào bãi cọc lúc nước lên thế nào? | – | bach-dang-938/nhu-dich | bach-dang-938/nhu-dich | ĐÚNG | Người dùng hỏi chi tiết về giai đoạn nhử địch trong trận Bạch Đằng năm 938. | 1 | 1.19 s |
| sb-thd-03 | Trần Hưng Đạo | Ngài kể trận Bạch Đằng năm 1288. | – | không sa bàn | không sa bàn (ảnh bach-dang-1288) | ĐÚNG | Người dùng hỏi về trận Bạch Đằng năm 1288 do Hưng Đạo Vương chỉ huy. | 1 | 1.13 s |
| sb-thd-04 | Trần Hưng Đạo | Bài Hịch tướng sĩ ngài viết để làm gì? | – | không sa bàn | không sa bàn (vẽ "hich-tuong-si") | ĐÚNG | Hỏi về tác phẩm Hịch tướng sĩ, không thuộc danh sách ảnh hay sa bàn. | 2 | 1.52 s |
| sb-nt-01 | Nguyễn Trãi | Thuyền Nam Hán mắc cọc ở Bạch Đằng năm 938 thế nào, tiên sinh kể ta nghe? | – | bach-dang-938/phan-cong | bach-dang-938/phan-cong | ĐÚNG | Người dùng hỏi chi tiết về diễn biến thuyền giặc mắc cọc tại trận Bạch Đằng 938. | 1 | 1.13 s |
| sb-nt-02 | Nguyễn Trãi | Tiên sinh có biết Ngô Quyền cho cắm cọc ở cửa biển Bạch Đằng ra sao không? | – | bach-dang-938/cam-coc | bach-dang-938/cam-coc | ĐÚNG | Người dùng hỏi chi tiết về kế cắm cọc của Ngô Quyền tại trận Bạch Đằng 938. | 2 | 1.70 s |
| sb-nt-03 | Nguyễn Trãi | Côn Sơn nơi tiên sinh ở ẩn có gì đẹp? | – | không sa bàn | không sa bàn (ảnh con-son) | ĐÚNG | Người dùng hỏi về cảnh sắc Côn Sơn nơi Nguyễn Trãi đang ở ẩn. | 1 | 1.16 s |
| sb-nt-04 | Nguyễn Trãi | Bình Ngô đại cáo tiên sinh viết vào lúc nào? | – | không sa bàn | không sa bàn (ảnh binh-ngo-dai-cao) | ĐÚNG | Câu hỏi hỏi trực tiếp về thời điểm ra đời của bài Bình Ngô đại cáo. | 1 | 1.43 s |
| sb-qt-01 | Quang Trung | Bệ hạ có biết Ngô Quyền nhử thuyền Nam Hán vào bãi cọc lúc triều lên không? | – | bach-dang-938/nhu-dich | bach-dang-938/nhu-dich | ĐÚNG | Câu hỏi hỏi đúng về giai đoạn nhử địch của trận Bạch Đằng năm 938. | 1 | 1.45 s |
| sb-qt-02 | Quang Trung | Thua ở Bạch Đằng năm 938, vua Nam Hán đã làm gì? | – | bach-dang-938/ket-cuc | bach-dang-938/ket-cuc | ĐÚNG | Câu hỏi về kết cục trận Bạch Đằng 938 của Ngô Quyền. | 1 | 1.32 s |
| sb-qt-03 | Quang Trung | Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | – | không sa bàn | không sa bàn (ảnh ngoc-hoi-dong-da) | ĐÚNG | Người dùng hỏi về trận Ngọc Hồi - Đống Đa, thuộc chủ đề có sẵn. | 1 | 1.23 s |
| sb-qt-04 | Quang Trung | Theo bệ hạ, người làm tướng cần đức tính gì? | – | không sa bàn | không sa bàn | ĐÚNG | Câu hỏi về đạo lý làm tướng, không thuộc chủ đề cụ thể nào. | 1 | 1.26 s |

## Log server của từng lượt

```text
[dao-dien] ngo-quyen · lượt 1 · "Ngài nhử quân Nam Hán vào bãi cọc thế nà…" → SA BÀN bach-dang-938/nhu-dich · tranh: không vẽ · lý do: Người dùng hỏi về chiến thuật nhử địch trong trận Bạch Đằng năm 938. · 1,39 s · 1 lần gọi · khóa #1 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Ngài kể cho tôi nghe trận Bạch Đằng ngài…" → SA BÀN bach-dang-938/keo-den · tranh: không vẽ · lý do: Người dùng hỏi về diễn biến trận Bạch Đằng năm 938. · 1,39 s · 1 lần gọi · khóa #2 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Cọc ngài cho cắm ở cửa biển làm bằng gì,…" → SA BÀN bach-dang-938/cam-coc · tranh: không vẽ · lý do: Người dùng hỏi chi tiết về kế cắm cọc trong trận Bạch Đằng năm 938. · 1,49 s · 1 lần gọi · khóa #3 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Lúc nước triều rút xuống thì quân ta đán…" → SA BÀN bach-dang-938/phan-cong · tranh: không vẽ · lý do: Người dùng hỏi về diễn biến phản công khi nước triều rút trong trận Bạch Đằng. · 1,52 s · 1 lần gọi + 1 lần gọi thêm (chậm quá 1,5 s hoặc lỗi) · khóa #4 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 2 · "Sau trận đó vua Nam Hán làm gì?" → SA BÀN bach-dang-938/ket-cuc · tranh: không vẽ · lý do: Câu hỏi về phản ứng của vua Nam Hán sau trận Bạch Đằng năm 938. · 1,15 s · 1 lần gọi · khóa #5 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 2 · "Rồi thuyền giặc mắc cọc ra sao?" → SA BÀN bach-dang-938/phan-cong · tranh: không vẽ · lý do: Hỏi về lúc thuyền giặc mắc bãi cọc, tiếp giai đoạn trận đánh. · 3,86 s · 1 lần gọi + 2 lần gọi thêm (chậm quá 1,5 s hoặc lỗi) · khóa #1 · model gemini-3.5-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Vì sao Kiều Công Tiễn lại đi cầu cứu Nam…" → SA BÀN bach-dang-938/keo-den · tranh: không vẽ · lý do: Câu hỏi về nguyên nhân dẫn đến trận Bạch Đằng, thuộc giai đoạn kéo đến của trận. · 1,63 s · 1 lần gọi + 1 lần gọi thêm (chậm quá 1,5 s hoặc lỗi) · khóa #2 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Ngài kể trận Bạch Đằng năm 1288 đi." → KHÔNG ẢNH · tranh: không vẽ · lý do: Người dùng hỏi về trận Bạch Đằng năm 1288, không thuộc thời kỳ của Ngô Quyền. · 1,15 s · 1 lần gọi · khóa #3 · model gemini-3.1-flash-lite
[dao-dien] ngo-quyen · lượt 1 · "Ngài thường dạy con cái điều gì?" → KHÔNG ẢNH · tranh: không vẽ · lý do: Câu hỏi về giáo dục con cái không thuộc các chủ đề có sẵn. · 1,10 s · 1 lần gọi · khóa #4 · model gemini-3.1-flash-lite
[dao-dien] tran-hung-dao · lượt 1 · "Ngày trước Ngô Quyền cắm cọc ở sông Bạch…" → SA BÀN bach-dang-938/cam-coc · tranh: không vẽ · lý do: Người dùng hỏi về cách cắm cọc của Ngô Quyền trong trận Bạch Đằng năm 938. · 0,99 s · 1 lần gọi · khóa #5 · model gemini-3.1-flash-lite
[dao-dien] tran-hung-dao · lượt 1 · "Năm 938, Ngô Quyền dụ thuyền Nam Hán vào…" → SA BÀN bach-dang-938/nhu-dich · tranh: không vẽ · lý do: Người dùng hỏi chi tiết về giai đoạn nhử địch trong trận Bạch Đằng năm 938. · 1,19 s · 1 lần gọi · khóa #1 · model gemini-3.1-flash-lite
[dao-dien] tran-hung-dao · lượt 1 · "Ngài kể trận Bạch Đằng năm 1288." → ẢNH bach-dang-1288 / bd1288-coc-btls · tranh: không vẽ · lý do: Người dùng hỏi về trận Bạch Đằng năm 1288 do Hưng Đạo Vương chỉ huy. · 1,13 s · 1 lần gọi · khóa #2 · model gemini-3.1-flash-lite
[dao-dien] tran-hung-dao · lượt 1 · "Bài Hịch tướng sĩ ngài viết để làm gì?" → KHÔNG ẢNH · tranh: vẽ "hich-tuong-si" · lý do: Hỏi về tác phẩm Hịch tướng sĩ, không thuộc danh sách ảnh hay sa bàn. · 1,52 s · 1 lần gọi + 1 lần gọi thêm (chậm quá 1,5 s hoặc lỗi) · khóa #3 · model gemini-3.1-flash-lite
[dao-dien] nguyen-trai · lượt 1 · "Thuyền Nam Hán mắc cọc ở Bạch Đằng năm 9…" → SA BÀN bach-dang-938/phan-cong · tranh: không vẽ · lý do: Người dùng hỏi chi tiết về diễn biến thuyền giặc mắc cọc tại trận Bạch Đằng 938. · 1,13 s · 1 lần gọi · khóa #4 · model gemini-3.1-flash-lite
[dao-dien] nguyen-trai · lượt 1 · "Tiên sinh có biết Ngô Quyền cho cắm cọc …" → SA BÀN bach-dang-938/cam-coc · tranh: không vẽ · lý do: Người dùng hỏi chi tiết về kế cắm cọc của Ngô Quyền tại trận Bạch Đằng 938. · 1,70 s · 1 lần gọi + 1 lần gọi thêm (chậm quá 1,5 s hoặc lỗi) · khóa #5 · model gemini-3.1-flash-lite
[dao-dien] nguyen-trai · lượt 1 · "Côn Sơn nơi tiên sinh ở ẩn có gì đẹp?" → ẢNH con-son / con-son-chua · tranh: không vẽ · lý do: Người dùng hỏi về cảnh sắc Côn Sơn nơi Nguyễn Trãi đang ở ẩn. · 1,16 s · 1 lần gọi · khóa #1 · model gemini-3.1-flash-lite
[dao-dien] nguyen-trai · lượt 1 · "Bình Ngô đại cáo tiên sinh viết vào lúc …" → ẢNH binh-ngo-dai-cao / binh-ngo-hoang-viet-van-tuyen · tranh: không vẽ · lý do: Câu hỏi hỏi trực tiếp về thời điểm ra đời của bài Bình Ngô đại cáo. · 1,43 s · 1 lần gọi · khóa #2 · model gemini-3.1-flash-lite
[dao-dien] quang-trung · lượt 1 · "Bệ hạ có biết Ngô Quyền nhử thuyền Nam H…" → SA BÀN bach-dang-938/nhu-dich · tranh: không vẽ · lý do: Câu hỏi hỏi đúng về giai đoạn nhử địch của trận Bạch Đằng năm 938. · 1,45 s · 1 lần gọi · khóa #3 · model gemini-3.1-flash-lite
[dao-dien] quang-trung · lượt 1 · "Thua ở Bạch Đằng năm 938, vua Nam Hán đã…" → SA BÀN bach-dang-938/ket-cuc · tranh: không vẽ · lý do: Câu hỏi về kết cục trận Bạch Đằng 938 của Ngô Quyền. · 1,32 s · 1 lần gọi · khóa #4 · model gemini-3.1-flash-lite
[dao-dien] quang-trung · lượt 1 · "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đ…" → ẢNH ngoc-hoi-dong-da / dong-da-go-tuong · tranh: không vẽ · lý do: Người dùng hỏi về trận Ngọc Hồi - Đống Đa, thuộc chủ đề có sẵn. · 1,23 s · 1 lần gọi · khóa #5 · model gemini-3.1-flash-lite
[dao-dien] quang-trung · lượt 1 · "Theo bệ hạ, người làm tướng cần đức tính…" → KHÔNG ẢNH · tranh: không vẽ · lý do: Câu hỏi về đạo lý làm tướng, không thuộc chủ đề cụ thể nào. · 1,26 s · 1 lần gọi · khóa #1 · model gemini-3.1-flash-lite
```
