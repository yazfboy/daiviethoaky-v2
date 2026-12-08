# Đo thời gian ra chữ đầu: bản Phase 8 và bản Phase 9, cùng một lần đo (AC7, Phase 9)

- Chạy lúc: 2026-12-08T06:25:24.070Z · bản mới: `http://localhost:3000` · bản cũ: `http://localhost:3100` (cả hai là bản build production, cùng máy, cùng khóa Gemini) · 3 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần tới bản cũ, một lần tới bản mới, cả hai chạy đủ luồng trình duyệt (`/api/chat`, chờ chữ đầu tối đa 1,5 s rồi gọi `/api/director`). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi `/api/chat` tới khi nhận dòng delta đầu tiên, đo qua HTTP.

| Câu hỏi | Trung vị bản cũ | Trung vị bản mới | p90 bản cũ | p90 bản mới | Chậm nhất bản cũ | Chậm nhất bản mới | Lần lỗi (cũ/mới) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 0.74 s | 0.66 s | 7.47 s | 1.18 s | 7.47 s | 1.18 s | 0/1 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 0.78 s | 0.80 s | 1.10 s | 0.83 s | 1.10 s | 0.83 s | 1/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 5.47 s | 6.05 s | 9.12 s | 9.17 s | 9.12 s | 9.17 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 6.38 s | 1.81 s | 10.81 s | 2.56 s | 10.81 s | 2.56 s | 0/0 |
| **Tất cả** | **1.18 s** | **0.94 s** | 9.12 s | 6.05 s | 10.81 s | 9.17 s | 1/1 |

- Đạo diễn (bản cũ): trung vị 4.05 s, p90 8.04 s, chậm nhất 8.04 s; 12 lượt: 5 sa bàn, 2 ảnh.
- Đạo diễn (bản mới): trung vị 4.44 s, p90 8.03 s, chậm nhất 8.03 s; 12 lượt: 4 sa bàn, 3 ảnh.
- Chênh trung vị bản mới − bản cũ: -0.25 s (ngưỡng AC9 Phase 8: ≤ 0,10 s).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Lỗi |
|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | bản cũ | 7.47 s | 9.01 s | 5.91 s → sa bàn bach-dang-1288/lui-quan |  |
| 1 | tran-hung-dao | bản mới | 0.92 s | – | 3.94 s → sa bàn bach-dang-1288/lui-quan | INTERRUPTED |
| 1 | quang-trung | bản cũ | 1.10 s | 2.07 s | 8.04 s → none |  |
| 1 | quang-trung | bản mới | 0.74 s | 1.41 s | 7.68 s → none |  |
| 1 | nguyen-trai | bản cũ | 5.47 s | 12.56 s | 3.39 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | nguyen-trai | bản mới | 6.05 s | 6.55 s | 4.44 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | ngo-quyen | bản cũ | 6.38 s | 7.51 s | 3.76 s → sa bàn bach-dang-938/keo-den |  |
| 1 | ngo-quyen | bản mới | 1.81 s | 2.74 s | 2.93 s → sa bàn bach-dang-938/keo-den |  |
| 2 | tran-hung-dao | bản mới | 0.66 s | 1.51 s | 2.47 s → sa bàn bach-dang-1288/lui-quan |  |
| 2 | tran-hung-dao | bản cũ | 0.74 s | 1.47 s | 8.03 s → none |  |
| 2 | quang-trung | bản mới | 0.83 s | 1.91 s | 6.74 s → none |  |
| 2 | quang-trung | bản cũ | 0.78 s | 1.59 s | 8.02 s → none |  |
| 2 | nguyen-trai | bản mới | 9.17 s | 18.15 s | 2.45 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | nguyen-trai | bản cũ | 9.12 s | 9.65 s | 3.94 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | ngo-quyen | bản mới | 2.56 s | 3.41 s | 8.03 s → none |  |
| 2 | ngo-quyen | bản cũ | 10.81 s | 11.93 s | 2.39 s → sa bàn bach-dang-938/keo-den |  |
| 3 | tran-hung-dao | bản cũ | 0.67 s | 1.50 s | 2.84 s → sa bàn bach-dang-1288/lui-quan |  |
| 3 | tran-hung-dao | bản mới | 1.18 s | 2.08 s | 6.52 s → none |  |
| 3 | quang-trung | bản cũ | 0.68 s | – | 6.53 s → none | INTERRUPTED |
| 3 | quang-trung | bản mới | 0.80 s | 2.48 s | 8.03 s → none |  |
| 3 | nguyen-trai | bản cũ | 1.18 s | 1.80 s | 8.04 s → none |  |
| 3 | nguyen-trai | bản mới | 0.67 s | 1.54 s | 1.98 s → binh-ngo-hoang-viet-van-tuyen |  |
| 3 | ngo-quyen | bản cũ | 0.96 s | 2.03 s | 4.05 s → sa bàn bach-dang-938/keo-den |  |
| 3 | ngo-quyen | bản mới | 0.94 s | 1.84 s | 4.65 s → sa bàn bach-dang-938/keo-den |  |
