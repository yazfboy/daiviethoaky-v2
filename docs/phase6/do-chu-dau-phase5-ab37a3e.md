# Đo thời gian ra chữ đầu: tắt và bật AI Đạo diễn (AC3, Phase 3)

- Chạy lúc: 2026-12-05T05:11:21.397Z · server: `http://localhost:3001` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat, như Phase 2) và một lần BẬT (gọi /api/chat cùng lúc với /api/director, như trình duyệt). Thứ tự tắt/bật đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo TẮT là số đo Phase 2 (cùng câu hỏi, cùng điều kiện). Tham khảo thêm: bảng eval Phase 2 (`eval/ket-qua.md`) đo trong tiến trình, trung vị 1,00–1,16 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 3.32 s | 2.89 s | 5.27 s | 4.51 s | 5.27 s | 4.51 s | 2/2 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 3.90 s | 3.19 s | 4.61 s | 3.90 s | 4.92 s | 4.26 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 3.72 s | 3.38 s | 6.71 s | 4.70 s | 6.71 s | 5.19 s | 1/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 0.90 s | 0.92 s | 2.64 s | 2.83 s | 2.64 s | 2.83 s | 2/1 |
| **Tất cả** | **3.42 s** | **2.94 s** | 4.92 s | 4.38 s | 6.71 s | 5.19 s | 5/3 |

- Đạo diễn (lượt BẬT): trung vị 1.29 s, chậm nhất 2.56 s; có ảnh 40/40 lượt.
- Chênh trung vị BẬT − TẮT: -0.49 s (ngưỡng AC4 Phase 5: ≤ 0,10 s).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Lỗi |
|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 3.42 s | 4.18 s | – |  |
| 1 | tran-hung-dao | bật | 2.39 s | 3.46 s | 2.20 s → bd1288-coc-btls |  |
| 1 | quang-trung | tắt | 4.40 s | 5.41 s | – |  |
| 1 | quang-trung | bật | 2.71 s | 3.63 s | 1.18 s → dong-da-go-tuong |  |
| 1 | nguyen-trai | tắt | 4.22 s | – | – | INTERRUPTED |
| 1 | nguyen-trai | bật | 2.13 s | 2.72 s | 1.31 s → binh-ngo-hoang-viet-van-tuyen |  |
| 1 | ngo-quyen | tắt | 0.97 s | 2.22 s | – |  |
| 1 | ngo-quyen | bật | 0.80 s | – | 1.31 s → bd938-mo-hinh-btls | INTERRUPTED |
| 2 | tran-hung-dao | bật | 4.30 s | 5.00 s | 1.18 s → bd1288-coc-btls |  |
| 2 | tran-hung-dao | tắt | 3.03 s | 4.15 s | – |  |
| 2 | quang-trung | bật | 2.94 s | 4.10 s | 1.59 s → dong-da-go-tuong |  |
| 2 | quang-trung | tắt | 2.76 s | 3.84 s | – |  |
| 2 | nguyen-trai | bật | 3.23 s | 3.61 s | 1.19 s → binh-ngo-hoang-viet-van-tuyen |  |
| 2 | nguyen-trai | tắt | 3.37 s | 3.92 s | – |  |
| 2 | ngo-quyen | bật | 1.33 s | 2.81 s | 2.56 s → bd938-mo-hinh-btls |  |
| 2 | ngo-quyen | tắt | 0.90 s | 1.86 s | – |  |
| 3 | tran-hung-dao | tắt | 5.27 s | 6.03 s | – |  |
| 3 | tran-hung-dao | bật | 4.38 s | 5.15 s | 2.47 s → bd1288-coc-btls |  |
| 3 | quang-trung | tắt | 3.90 s | 4.98 s | – |  |
| 3 | quang-trung | bật | 2.41 s | 3.39 s | 1.30 s → dong-da-go-tuong |  |
| 3 | nguyen-trai | tắt | 1.89 s | 2.44 s | – |  |
| 3 | nguyen-trai | bật | 2.59 s | 3.22 s | 1.62 s → binh-ngo-hoang-viet-van-tuyen |  |
| 3 | ngo-quyen | tắt | 0.93 s | – | – | INTERRUPTED |
| 3 | ngo-quyen | bật | 0.83 s | 1.94 s | 1.19 s → bd938-mo-hinh-btls |  |
| 4 | tran-hung-dao | bật | 4.51 s | 5.33 s | 0.70 s → bd1288-coc-btls |  |
| 4 | tran-hung-dao | tắt | 3.49 s | 4.41 s | – |  |
| 4 | quang-trung | bật | 2.48 s | 6.70 s | 1.63 s → dong-da-go-tuong |  |
| 4 | quang-trung | tắt | 4.61 s | 5.47 s | – |  |
| 4 | nguyen-trai | bật | 3.47 s | 3.78 s | 1.07 s → binh-ngo-hoang-viet-van-tuyen |  |
| 4 | nguyen-trai | tắt | 3.86 s | 4.32 s | – |  |
| 4 | ngo-quyen | bật | 0.74 s | 1.96 s | 0.91 s → bd938-mo-hinh-btls |  |
| 4 | ngo-quyen | tắt | 0.78 s | 2.07 s | – |  |
| 5 | tran-hung-dao | tắt | 4.92 s | 6.09 s | – |  |
| 5 | tran-hung-dao | bật | 2.98 s | 4.09 s | 1.48 s → bd1288-coc-btls |  |
| 5 | quang-trung | tắt | 3.96 s | 4.72 s | – |  |
| 5 | quang-trung | bật | 3.40 s | 4.24 s | 1.24 s → dong-da-go-tuong |  |
| 5 | nguyen-trai | tắt | 3.44 s | 3.89 s | – |  |
| 5 | nguyen-trai | bật | 3.49 s | 4.01 s | 1.43 s → binh-ngo-hoang-viet-van-tuyen |  |
| 5 | ngo-quyen | tắt | 2.64 s | 3.73 s | – |  |
| 5 | ngo-quyen | bật | 0.85 s | 2.65 s | 1.19 s → bd938-mo-hinh-btls |  |
| 6 | tran-hung-dao | bật | 2.89 s | 4.82 s | 1.57 s → bd1288-coc-btls |  |
| 6 | tran-hung-dao | tắt | 3.32 s | 4.40 s | – |  |
| 6 | quang-trung | bật | 3.61 s | 4.49 s | 1.18 s → dong-da-go-tuong |  |
| 6 | quang-trung | tắt | 3.72 s | 4.56 s | – |  |
| 6 | nguyen-trai | bật | 5.19 s | 5.78 s | 1.63 s → binh-ngo-hoang-viet-van-tuyen |  |
| 6 | nguyen-trai | tắt | 6.71 s | 7.19 s | – |  |
| 6 | ngo-quyen | bật | 0.76 s | 1.75 s | 0.96 s → bd938-mo-hinh-btls |  |
| 6 | ngo-quyen | tắt | 0.73 s | 1.78 s | – |  |
| 7 | tran-hung-dao | tắt | 3.15 s | 4.12 s | – |  |
| 7 | tran-hung-dao | bật | 1.35 s | 2.76 s | 1.29 s → bd1288-coc-btls |  |
| 7 | quang-trung | tắt | 4.04 s | 4.84 s | – |  |
| 7 | quang-trung | bật | 3.19 s | 4.61 s | 1.80 s → dong-da-go-tuong |  |
| 7 | nguyen-trai | tắt | 4.43 s | 4.95 s | – |  |
| 7 | nguyen-trai | bật | 3.76 s | 4.38 s | 1.11 s → binh-ngo-hoang-viet-van-tuyen |  |
| 7 | ngo-quyen | tắt | 1.04 s | 5.64 s | – |  |
| 7 | ngo-quyen | bật | 0.92 s | 1.96 s | 1.26 s → bd938-mo-hinh-btls |  |
| 8 | tran-hung-dao | bật | 0.79 s | – | 1.11 s → bd1288-coc-btls | INTERRUPTED |
| 8 | tran-hung-dao | tắt | 0.97 s | 2.33 s | – |  |
| 8 | quang-trung | bật | 3.90 s | 4.89 s | 1.37 s → dong-da-go-tuong |  |
| 8 | quang-trung | tắt | 2.46 s | 3.40 s | – |  |
| 8 | nguyen-trai | bật | 3.02 s | 3.66 s | 1.19 s → binh-ngo-hoang-viet-van-tuyen |  |
| 8 | nguyen-trai | tắt | 3.24 s | 3.78 s | – |  |
| 8 | ngo-quyen | bật | 2.83 s | 4.32 s | 1.04 s → bd938-mo-hinh-btls |  |
| 8 | ngo-quyen | tắt | 0.94 s | 2.40 s | – |  |
| 9 | tran-hung-dao | tắt | 0.94 s | – | – | INTERRUPTED |
| 9 | tran-hung-dao | bật | 1.01 s | – | 1.35 s → bd1288-coc-btls | INTERRUPTED |
| 9 | quang-trung | tắt | 3.65 s | 4.73 s | – |  |
| 9 | quang-trung | bật | 3.61 s | 4.44 s | 1.43 s → dong-da-go-tuong |  |
| 9 | nguyen-trai | tắt | 3.72 s | 4.42 s | – |  |
| 9 | nguyen-trai | bật | 4.70 s | 5.34 s | 1.41 s → binh-ngo-hoang-viet-van-tuyen |  |
| 9 | ngo-quyen | tắt | 0.84 s | – | – | INTERRUPTED |
| 9 | ngo-quyen | bật | 1.29 s | 2.31 s | 1.36 s → bd938-mo-hinh-btls |  |
| 10 | tran-hung-dao | bật | 1.14 s | 2.08 s | 1.00 s → bd1288-coc-btls |  |
| 10 | tran-hung-dao | tắt | 0.97 s | – | – | INTERRUPTED |
| 10 | quang-trung | bật | 4.26 s | 5.32 s | 1.15 s → dong-da-go-tuong |  |
| 10 | quang-trung | tắt | 4.92 s | 6.07 s | – |  |
| 10 | nguyen-trai | bật | 3.38 s | 4.11 s | 1.21 s → binh-ngo-hoang-viet-van-tuyen |  |
| 10 | nguyen-trai | tắt | 3.74 s | 4.25 s | – |  |
| 10 | ngo-quyen | bật | 0.93 s | 1.82 s | 2.19 s → bd938-mo-hinh-btls |  |
| 10 | ngo-quyen | tắt | 0.87 s | 2.58 s | – |  |
