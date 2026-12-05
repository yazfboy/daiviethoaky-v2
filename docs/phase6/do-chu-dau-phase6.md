# Đo thời gian ra chữ đầu: tắt và bật AI Đạo diễn (AC3, Phase 3)

- Chạy lúc: 2026-12-05T05:04:04.242Z · server: `http://localhost:3000` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat, như Phase 2) và một lần BẬT (gọi /api/chat cùng lúc với /api/director, như trình duyệt). Thứ tự tắt/bật đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo TẮT là số đo Phase 2 (cùng câu hỏi, cùng điều kiện). Tham khảo thêm: bảng eval Phase 2 (`eval/ket-qua.md`) đo trong tiến trình, trung vị 1,00–1,16 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 3.00 s | 3.42 s | 4.14 s | 6.53 s | 4.20 s | 7.68 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 3.44 s | 3.64 s | 4.35 s | 4.18 s | 4.90 s | 4.46 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 2.29 s | 2.36 s | 3.05 s | 3.13 s | 4.64 s | 3.42 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 0.90 s | 0.87 s | 3.48 s | 4.81 s | 3.48 s | 4.81 s | 1/2 |
| **Tất cả** | **2.68 s** | **2.83 s** | 4.29 s | 4.68 s | 4.90 s | 7.68 s | 1/2 |

- Đạo diễn (lượt BẬT): trung vị 1.39 s, chậm nhất 6.01 s; có ảnh 40/40 lượt.
- Chênh trung vị BẬT − TẮT: 0.15 s (ngưỡng AC4 Phase 5: ≤ 0,10 s).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Lỗi |
|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 3.40 s | 4.37 s | – |  |
| 1 | tran-hung-dao | bật | 2.53 s | 3.38 s | 1.21 s → bd1288-coc-btls |  |
| 1 | quang-trung | tắt | 2.65 s | 3.67 s | – |  |
| 1 | quang-trung | bật | 3.64 s | 4.98 s | 1.48 s → dong-da-go-tuong |  |
| 1 | nguyen-trai | tắt | 1.64 s | 2.28 s | – |  |
| 1 | nguyen-trai | bật | 3.13 s | 3.71 s | 3.01 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | ngo-quyen | tắt | 3.48 s | 4.79 s | – |  |
| 1 | ngo-quyen | bật | 0.80 s | 1.98 s | 2.35 s → bd938-mo-hinh-btls |  |
| 2 | tran-hung-dao | bật | 4.68 s | 5.50 s | 1.13 s → bd1288-coc-btls |  |
| 2 | tran-hung-dao | tắt | 2.68 s | 3.49 s | – |  |
| 2 | quang-trung | bật | 2.89 s | 4.24 s | 1.16 s → dong-da-go-tuong |  |
| 2 | quang-trung | tắt | 3.18 s | 4.05 s | – |  |
| 2 | nguyen-trai | bật | 3.42 s | 4.00 s | 1.05 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | nguyen-trai | tắt | 2.47 s | 2.98 s | – |  |
| 2 | ngo-quyen | bật | 4.81 s | 5.96 s | 0.84 s → bd938-mo-hinh-btls |  |
| 2 | ngo-quyen | tắt | 0.91 s | 1.90 s | – |  |
| 3 | tran-hung-dao | tắt | 4.14 s | 5.11 s | – |  |
| 3 | tran-hung-dao | bật | 3.72 s | 4.69 s | 1.19 s → bd1288-coc-btls |  |
| 3 | quang-trung | tắt | 4.35 s | 5.34 s | – |  |
| 3 | quang-trung | bật | 2.51 s | 3.40 s | 1.25 s → dong-da-go-tuong |  |
| 3 | nguyen-trai | tắt | 3.05 s | 3.57 s | – |  |
| 3 | nguyen-trai | bật | 1.60 s | 2.12 s | 6.01 s → binh-ngo-hoang-viet-van-tuyen |  |
| 3 | ngo-quyen | tắt | 0.94 s | 1.75 s | – |  |
| 3 | ngo-quyen | bật | 0.76 s | – | 1.29 s → bd938-mo-hinh-btls | INTERRUPTED |
| 4 | tran-hung-dao | bật | 2.53 s | 3.33 s | 3.37 s → bd1288-coc-btls |  |
| 4 | tran-hung-dao | tắt | 3.09 s | 4.52 s | – |  |
| 4 | quang-trung | bật | 1.89 s | 2.76 s | 3.71 s → dong-da-go-tuong |  |
| 4 | quang-trung | tắt | 4.29 s | 5.38 s | – |  |
| 4 | nguyen-trai | bật | 1.93 s | 2.45 s | 1.21 s → binh-ngo-hoang-viet-van-tuyen |  |
| 4 | nguyen-trai | tắt | 1.86 s | 2.31 s | – |  |
| 4 | ngo-quyen | bật | 1.12 s | 2.88 s | 1.40 s → bd938-mo-hinh-btls |  |
| 4 | ngo-quyen | tắt | 0.76 s | 2.31 s | – |  |
| 5 | tran-hung-dao | tắt | 2.65 s | 3.57 s | – |  |
| 5 | tran-hung-dao | bật | 7.68 s | 8.61 s | 1.30 s → bd1288-coc-btls |  |
| 5 | quang-trung | tắt | 2.22 s | 4.19 s | – |  |
| 5 | quang-trung | bật | 4.18 s | 6.71 s | 4.05 s → dong-da-go-tuong |  |
| 5 | nguyen-trai | tắt | 2.29 s | 4.86 s | – |  |
| 5 | nguyen-trai | bật | 2.42 s | 3.01 s | 2.24 s → binh-ngo-hoang-viet-van-tuyen |  |
| 5 | ngo-quyen | tắt | 1.16 s | – | – | INTERRUPTED |
| 5 | ngo-quyen | bật | 1.11 s | 2.48 s | 4.43 s → bd938-mo-hinh-btls |  |
| 6 | tran-hung-dao | bật | 4.39 s | 5.23 s | 5.55 s → bd1288-coc-btls |  |
| 6 | tran-hung-dao | tắt | 2.74 s | 3.58 s | – |  |
| 6 | quang-trung | bật | 2.83 s | 3.94 s | 1.14 s → dong-da-go-tuong |  |
| 6 | quang-trung | tắt | 3.44 s | 4.43 s | – |  |
| 6 | nguyen-trai | bật | 2.72 s | 3.27 s | 1.50 s → binh-ngo-hoang-viet-van-tuyen |  |
| 6 | nguyen-trai | tắt | 4.64 s | 5.14 s | – |  |
| 6 | ngo-quyen | bật | 0.87 s | 1.59 s | 2.80 s → bd938-mo-hinh-btls |  |
| 6 | ngo-quyen | tắt | 0.76 s | 1.57 s | – |  |
| 7 | tran-hung-dao | tắt | 3.66 s | 4.78 s | – |  |
| 7 | tran-hung-dao | bật | 6.53 s | 7.46 s | 1.74 s → bd1288-coc-btls |  |
| 7 | quang-trung | tắt | 3.42 s | 4.49 s | – |  |
| 7 | quang-trung | bật | 3.80 s | 4.51 s | 1.38 s → dong-da-go-tuong |  |
| 7 | nguyen-trai | tắt | 1.75 s | 2.50 s | – |  |
| 7 | nguyen-trai | bật | 2.83 s | 3.23 s | 4.95 s → binh-ngo-hoang-viet-van-tuyen |  |
| 7 | ngo-quyen | tắt | 1.21 s | 2.36 s | – |  |
| 7 | ngo-quyen | bật | 1.24 s | 2.08 s | 2.00 s → bd938-mo-hinh-btls |  |
| 8 | tran-hung-dao | bật | 3.14 s | 4.28 s | 4.52 s → bd1288-coc-btls |  |
| 8 | tran-hung-dao | tắt | 4.20 s | 5.00 s | – |  |
| 8 | quang-trung | bật | 3.85 s | 8.66 s | 1.39 s → dong-da-go-tuong |  |
| 8 | quang-trung | tắt | 4.00 s | 5.07 s | – |  |
| 8 | nguyen-trai | bật | 2.36 s | 2.97 s | 1.43 s → binh-ngo-hoang-viet-van-tuyen |  |
| 8 | nguyen-trai | tắt | 2.40 s | 2.85 s | – |  |
| 8 | ngo-quyen | bật | 0.77 s | 1.75 s | 1.18 s → bd938-mo-hinh-btls |  |
| 8 | ngo-quyen | tắt | 0.83 s | 2.04 s | – |  |
| 9 | tran-hung-dao | tắt | 2.63 s | 3.64 s | – |  |
| 9 | tran-hung-dao | bật | 2.99 s | 4.16 s | 1.07 s → bd1288-coc-btls |  |
| 9 | quang-trung | tắt | 4.90 s | 5.81 s | – |  |
| 9 | quang-trung | bật | 4.46 s | 5.59 s | 2.96 s → dong-da-go-tuong |  |
| 9 | nguyen-trai | tắt | 2.77 s | 3.42 s | – |  |
| 9 | nguyen-trai | bật | 1.66 s | 5.47 s | 1.19 s → binh-ngo-hoang-viet-van-tuyen |  |
| 9 | ngo-quyen | tắt | 0.90 s | 1.87 s | – |  |
| 9 | ngo-quyen | bật | 0.71 s | 1.50 s | 1.21 s → bd938-mo-hinh-btls |  |
| 10 | tran-hung-dao | bật | 3.42 s | 4.56 s | 1.33 s → bd1288-coc-btls |  |
| 10 | tran-hung-dao | tắt | 3.00 s | 3.99 s | – |  |
| 10 | quang-trung | bật | 3.98 s | 5.24 s | 1.51 s → dong-da-go-tuong |  |
| 10 | quang-trung | tắt | 4.22 s | 5.25 s | – |  |
| 10 | nguyen-trai | bật | 2.23 s | 2.83 s | 1.10 s → binh-ngo-hoang-viet-van-tuyen |  |
| 10 | nguyen-trai | tắt | 2.22 s | 2.80 s | – |  |
| 10 | ngo-quyen | bật | 0.89 s | – | 1.10 s → bd938-mo-hinh-btls | INTERRUPTED |
| 10 | ngo-quyen | tắt | 0.73 s | 1.77 s | – |  |
