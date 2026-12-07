# Đo thời gian ra chữ đầu: bản cũ và bản mới, cùng một lần đo (AC9, Phase 8)

- Chạy lúc: 2026-12-07T06:42:53.529Z · bản mới: `http://localhost:3101` · bản cũ: `http://localhost:3200` (cả hai là bản build production, cùng máy, cùng khóa Gemini) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần tới bản cũ, một lần tới bản mới, cả hai chạy đủ luồng trình duyệt (`/api/chat`, chờ chữ đầu tối đa 1,5 s rồi gọi `/api/director`). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi `/api/chat` tới khi nhận dòng delta đầu tiên, đo qua HTTP.

| Câu hỏi | Trung vị bản cũ | Trung vị bản mới | p90 bản cũ | p90 bản mới | Chậm nhất bản cũ | Chậm nhất bản mới | Lần lỗi (cũ/mới) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 0.71 s | 0.63 s | 0.89 s | 0.88 s | 1.10 s | 0.88 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 0.71 s | 0.82 s | 0.83 s | 1.18 s | 0.86 s | 1.20 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 0.69 s | 0.78 s | 0.91 s | 0.93 s | 1.10 s | 1.06 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 0.71 s | 0.75 s | 0.99 s | 0.86 s | 1.07 s | 1.38 s | 0/0 |
| **Tất cả** | **0.71 s** | **0.77 s** | 0.91 s | 0.97 s | 1.10 s | 1.38 s | 0/0 |

- Đạo diễn (bản cũ): trung vị 1.28 s, p90 2.45 s, chậm nhất 2.66 s; 40 lượt: 0 sa bàn, 40 ảnh.
- Đạo diễn (bản mới): trung vị 1.32 s, p90 2.49 s, chậm nhất 2.68 s; 40 lượt: 30 sa bàn, 10 ảnh.
- Chênh trung vị bản mới − bản cũ: 0.05 s (ngưỡng AC9 Phase 8: ≤ 0,10 s).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Lỗi |
|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | bản cũ | 0.89 s | 1.73 s | 1.26 s → bd1288-coc-btls |  |
| 1 | tran-hung-dao | bản mới | 0.88 s | 1.91 s | 0.92 s → sa bàn bach-dang-1288/lui-quan |  |
| 1 | quang-trung | bản cũ | 0.71 s | 1.49 s | 1.22 s → dong-da-go-tuong |  |
| 1 | quang-trung | bản mới | 0.97 s | 1.73 s | 1.30 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 1 | nguyen-trai | bản cũ | 0.70 s | 1.60 s | 1.30 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | nguyen-trai | bản mới | 0.71 s | 1.40 s | 1.21 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | ngo-quyen | bản cũ | 0.86 s | 1.76 s | 1.80 s → bd938-mo-hinh-btls |  |
| 1 | ngo-quyen | bản mới | 0.75 s | 1.87 s | 1.72 s → sa bàn bach-dang-938/keo-den |  |
| 2 | tran-hung-dao | bản mới | 0.88 s | 1.52 s | 1.00 s → sa bàn bach-dang-1288/lui-quan |  |
| 2 | tran-hung-dao | bản cũ | 0.66 s | 1.83 s | 1.16 s → bd1288-coc-btls |  |
| 2 | quang-trung | bản mới | 1.18 s | 2.38 s | 1.50 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 2 | quang-trung | bản cũ | 0.66 s | 1.74 s | 1.20 s → dong-da-go-tuong |  |
| 2 | nguyen-trai | bản mới | 0.90 s | 1.49 s | 1.22 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | nguyen-trai | bản cũ | 1.10 s | 1.90 s | 1.18 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | ngo-quyen | bản mới | 1.38 s | 2.33 s | 1.52 s → sa bàn bach-dang-938/keo-den |  |
| 2 | ngo-quyen | bản cũ | 0.66 s | 1.41 s | 1.12 s → bd938-mo-hinh-btls |  |
| 3 | tran-hung-dao | bản cũ | 0.87 s | 1.73 s | 1.99 s → bd1288-coc-btls |  |
| 3 | tran-hung-dao | bản mới | 0.63 s | 1.61 s | 1.05 s → sa bàn bach-dang-1288/lui-quan |  |
| 3 | quang-trung | bản cũ | 0.86 s | 1.99 s | 1.04 s → dong-da-go-tuong |  |
| 3 | quang-trung | bản mới | 0.68 s | 1.66 s | 1.03 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 3 | nguyen-trai | bản cũ | 0.67 s | 1.27 s | 1.26 s → binh-ngo-hoang-viet-van-tuyen |  |
| 3 | nguyen-trai | bản mới | 0.89 s | 1.52 s | 1.25 s → binh-ngo-hoang-viet-van-tuyen |  |
| 3 | ngo-quyen | bản cũ | 0.99 s | 2.08 s | 1.12 s → bd938-mo-hinh-btls |  |
| 3 | ngo-quyen | bản mới | 0.64 s | 1.57 s | 1.21 s → sa bàn bach-dang-938/keo-den |  |
| 4 | tran-hung-dao | bản mới | 0.51 s | 1.14 s | 2.34 s → sa bàn bach-dang-1288/lui-quan |  |
| 4 | tran-hung-dao | bản cũ | 0.64 s | 1.34 s | 1.18 s → bd1288-coc-btls |  |
| 4 | quang-trung | bản mới | 0.82 s | 2.52 s | 1.05 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 4 | quang-trung | bản cũ | 0.81 s | 1.89 s | 2.47 s → dong-da-go-tuong |  |
| 4 | nguyen-trai | bản mới | 0.93 s | 1.45 s | 2.18 s → binh-ngo-hoang-viet-van-tuyen |  |
| 4 | nguyen-trai | bản cũ | 0.69 s | 1.30 s | 1.96 s → binh-ngo-hoang-viet-van-tuyen |  |
| 4 | ngo-quyen | bản mới | 0.80 s | 1.71 s | 1.14 s → sa bàn bach-dang-938/keo-den |  |
| 4 | ngo-quyen | bản cũ | 0.62 s | 1.84 s | 2.39 s → bd938-mo-hinh-btls |  |
| 5 | tran-hung-dao | bản cũ | 0.80 s | 1.56 s | 1.87 s → bd1288-coc-btls |  |
| 5 | tran-hung-dao | bản mới | 0.80 s | 1.76 s | 1.14 s → sa bàn bach-dang-1288/lui-quan |  |
| 5 | quang-trung | bản cũ | 0.72 s | 1.79 s | 1.16 s → dong-da-go-tuong |  |
| 5 | quang-trung | bản mới | 0.69 s | 1.66 s | 1.94 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 5 | nguyen-trai | bản cũ | 0.83 s | 1.47 s | 1.76 s → binh-ngo-hoang-viet-van-tuyen |  |
| 5 | nguyen-trai | bản mới | 0.83 s | 1.54 s | 2.68 s → binh-ngo-hoang-viet-van-tuyen |  |
| 5 | ngo-quyen | bản cũ | 1.07 s | 1.89 s | 1.00 s → bd938-mo-hinh-btls |  |
| 5 | ngo-quyen | bản mới | 0.75 s | 2.06 s | 2.42 s → sa bàn bach-dang-938/keo-den |  |
| 6 | tran-hung-dao | bản mới | 0.53 s | 1.80 s | 1.45 s → sa bàn bach-dang-1288/lui-quan |  |
| 6 | tran-hung-dao | bản cũ | 0.76 s | 1.76 s | 1.04 s → bd1288-coc-btls |  |
| 6 | quang-trung | bản mới | 0.93 s | 1.82 s | 1.09 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 6 | quang-trung | bản cũ | 0.81 s | 1.59 s | 2.45 s → dong-da-go-tuong |  |
| 6 | nguyen-trai | bản mới | 0.75 s | 1.23 s | 2.43 s → binh-ngo-hoang-viet-van-tuyen |  |
| 6 | nguyen-trai | bản cũ | 0.84 s | 1.59 s | 1.10 s → binh-ngo-hoang-viet-van-tuyen |  |
| 6 | ngo-quyen | bản mới | 0.66 s | 1.91 s | 2.41 s → sa bàn bach-dang-938/keo-den |  |
| 6 | ngo-quyen | bản cũ | 0.71 s | 1.76 s | 1.55 s → bd938-mo-hinh-btls |  |
| 7 | tran-hung-dao | bản cũ | 0.71 s | 1.54 s | 1.43 s → bd1288-coc-btls |  |
| 7 | tran-hung-dao | bản mới | 0.63 s | 1.65 s | 2.49 s → sa bàn bach-dang-1288/lui-quan |  |
| 7 | quang-trung | bản cũ | 0.83 s | 1.66 s | 2.32 s → dong-da-go-tuong |  |
| 7 | quang-trung | bản mới | 0.84 s | 1.98 s | 2.36 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 7 | nguyen-trai | bản cũ | 0.91 s | 1.49 s | 2.66 s → binh-ngo-hoang-viet-van-tuyen |  |
| 7 | nguyen-trai | bản mới | 0.65 s | 1.38 s | 2.62 s → binh-ngo-hoang-viet-van-tuyen |  |
| 7 | ngo-quyen | bản cũ | 0.72 s | 1.78 s | 2.54 s → bd938-mo-hinh-btls |  |
| 7 | ngo-quyen | bản mới | 0.67 s | 1.64 s | 1.22 s → sa bàn bach-dang-938/keo-den |  |
| 8 | tran-hung-dao | bản mới | 0.63 s | 1.25 s | 1.19 s → sa bàn bach-dang-1288/lui-quan |  |
| 8 | tran-hung-dao | bản cũ | 0.70 s | 1.67 s | 1.28 s → bd1288-coc-btls |  |
| 8 | quang-trung | bản mới | 1.20 s | 2.14 s | 1.48 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 8 | quang-trung | bản cũ | 0.66 s | 1.53 s | 2.46 s → dong-da-go-tuong |  |
| 8 | nguyen-trai | bản mới | 0.66 s | 1.39 s | 2.53 s → binh-ngo-hoang-viet-van-tuyen |  |
| 8 | nguyen-trai | bản cũ | 0.67 s | 1.35 s | 2.43 s → binh-ngo-hoang-viet-van-tuyen |  |
| 8 | ngo-quyen | bản mới | 0.86 s | 1.98 s | 1.74 s → sa bàn bach-dang-938/keo-den |  |
| 8 | ngo-quyen | bản cũ | 0.71 s | 1.83 s | 1.36 s → bd938-mo-hinh-btls |  |
| 9 | tran-hung-dao | bản cũ | 1.10 s | 2.62 s | 1.28 s → bd1288-coc-btls |  |
| 9 | tran-hung-dao | bản mới | 0.77 s | 1.52 s | 1.44 s → sa bàn bach-dang-1288/lui-quan |  |
| 9 | quang-trung | bản cũ | 0.68 s | 1.57 s | 1.42 s → dong-da-go-tuong |  |
| 9 | quang-trung | bản mới | 0.81 s | 1.61 s | 1.09 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 9 | nguyen-trai | bản cũ | 0.65 s | 1.21 s | 1.19 s → binh-ngo-hoang-viet-van-tuyen |  |
| 9 | nguyen-trai | bản mới | 1.06 s | 1.78 s | 2.32 s → binh-ngo-hoang-viet-van-tuyen |  |
| 9 | ngo-quyen | bản cũ | 0.87 s | 2.03 s | 1.27 s → bd938-mo-hinh-btls |  |
| 9 | ngo-quyen | bản mới | 0.72 s | 1.85 s | 1.32 s → sa bàn bach-dang-938/keo-den |  |
| 10 | tran-hung-dao | bản mới | 0.68 s | 1.41 s | 1.29 s → sa bàn bach-dang-1288/lui-quan |  |
| 10 | tran-hung-dao | bản cũ | 0.62 s | 1.41 s | 0.99 s → bd1288-coc-btls |  |
| 10 | quang-trung | bản mới | 0.67 s | 1.79 s | 1.27 s → sa bàn ngoc-hoi-dong-da-1789/rut-quan |  |
| 10 | quang-trung | bản cũ | 0.71 s | 2.04 s | 1.15 s → dong-da-go-tuong |  |
| 10 | nguyen-trai | bản mới | 0.78 s | 1.47 s | 2.49 s → binh-ngo-hoang-viet-van-tuyen |  |
| 10 | nguyen-trai | bản cũ | 0.64 s | 1.32 s | 1.29 s → binh-ngo-hoang-viet-van-tuyen |  |
| 10 | ngo-quyen | bản mới | 0.86 s | 1.92 s | 1.11 s → sa bàn bach-dang-938/keo-den |  |
| 10 | ngo-quyen | bản cũ | 0.68 s | 1.71 s | 0.86 s → bd938-mo-hinh-btls |  |
