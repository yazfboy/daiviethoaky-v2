# Đo thời gian ra chữ đầu: tắt và bật minh họa bằng video (AC6, Phase 4)

- Chạy lúc: 2026-11-29T00:36:27.840Z · server: `http://localhost:3014` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat) và một lần BẬT VIDEO (đúng như trình duyệt: gửi /api/chat; khi lời thoại ra chữ đầu, hoặc sau tối đa 1,5 s, gọi /api/director có video: true rồi /api/video). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo nền Phase 3 (`eval/do-chu-dau.md`, cùng câu hỏi): trung vị TẮT 0.88 s · BẬT (đạo diễn, ảnh) 0.87 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 0.85 s | 1.07 s | 1.23 s | 1.64 s | 1.92 s | 2.30 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 1.03 s | 1.04 s | 1.18 s | 1.65 s | 1.25 s | 3.26 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 1.02 s | 0.99 s | 1.12 s | 1.16 s | 1.18 s | 1.64 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 1.20 s | 1.22 s | 1.54 s | 1.34 s | 1.69 s | 1.49 s | 0/0 |
| **Tất cả** | **1.03 s** | **1.09 s** | 1.28 s | 1.64 s | 1.92 s | 3.26 s | 0/0 |

- Đạo diễn (lượt BẬT): trung vị 1.95 s, chậm nhất 5.65 s; có ảnh 39/40 lượt.
- Video (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/video trả về): trung vị 3.23 s, p90 16.37 s, chậm nhất 25.68 s; có video 39/39 lượt. Vòng 1 là lượt tìm và cắt thật; các vòng sau trùng đề bài nên lấy từ bộ nhớ đệm.
- Chênh trung vị BẬT − TẮT: 0.06 s (âm hoặc trong khoảng dao động ±0,15 s nghĩa là không chậm hơn).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Video | Lỗi |
|---|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 1.92 s | 2.64 s | – | – |  |
| 1 | tran-hung-dao | bật | 1.64 s | 2.82 s | 2.52 s → bd1288-coc-btls | 16.50 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 1 | quang-trung | tắt | 1.09 s | 1.92 s | – | – |  |
| 1 | quang-trung | bật | 3.26 s | 4.19 s | 5.65 s → dong-da-go-tuong | 25.68 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 1 | nguyen-trai | tắt | 0.88 s | 1.55 s | – | – |  |
| 1 | nguyen-trai | bật | 1.64 s | 2.06 s | 2.87 s → binh-ngo-hoang-viet-van-tuyen | 16.37 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 1 | ngo-quyen | tắt | 1.54 s | 2.28 s | – | – |  |
| 1 | ngo-quyen | bật | 1.00 s | 1.77 s | 1.49 s → bd938-mo-hinh-btls | 19.25 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | tran-hung-dao | bật | 0.79 s | 1.33 s | 2.78 s → bd1288-coc-btls | 3.59 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 2 | tran-hung-dao | tắt | 0.95 s | 1.53 s | – | – |  |
| 2 | quang-trung | bật | 0.95 s | 1.53 s | 0.94 s → none | – |  |
| 2 | quang-trung | tắt | 0.93 s | 1.70 s | – | – |  |
| 2 | nguyen-trai | bật | 0.70 s | 1.16 s | 2.35 s → binh-ngo-hoang-viet-van-tuyen | 3.08 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 2 | nguyen-trai | tắt | 0.90 s | 1.44 s | – | – |  |
| 2 | ngo-quyen | bật | 1.17 s | 2.16 s | 1.95 s → bd938-mo-hinh-btls | 3.15 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | ngo-quyen | tắt | 1.14 s | 1.80 s | – | – |  |
| 3 | tran-hung-dao | tắt | 0.85 s | 1.39 s | – | – |  |
| 3 | tran-hung-dao | bật | 1.07 s | 1.53 s | 1.86 s → bd1288-coc-btls | 2.96 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 3 | quang-trung | tắt | 0.89 s | 2.01 s | – | – |  |
| 3 | quang-trung | bật | 1.10 s | 1.80 s | 1.54 s → dong-da-go-tuong | 2.65 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 3 | nguyen-trai | tắt | 1.03 s | 1.11 s | – | – |  |
| 3 | nguyen-trai | bật | 0.80 s | 1.16 s | 2.76 s → binh-ngo-hoang-viet-van-tuyen | 3.58 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 3 | ngo-quyen | tắt | 1.13 s | 2.04 s | – | – |  |
| 3 | ngo-quyen | bật | 1.14 s | 2.05 s | 1.56 s → bd938-mo-hinh-btls | 2.71 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | tran-hung-dao | bật | 1.00 s | 1.59 s | 3.18 s → bd1288-coc-btls | 4.20 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 4 | tran-hung-dao | tắt | 0.81 s | 1.72 s | – | – |  |
| 4 | quang-trung | bật | 0.80 s | 1.53 s | 1.63 s → dong-da-go-tuong | 2.44 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 4 | quang-trung | tắt | 0.94 s | 1.92 s | – | – |  |
| 4 | nguyen-trai | bật | 1.02 s | 1.28 s | 2.87 s → binh-ngo-hoang-viet-van-tuyen | 3.92 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 4 | nguyen-trai | tắt | 1.03 s | 1.53 s | – | – |  |
| 4 | ngo-quyen | bật | 1.22 s | 1.99 s | 1.66 s → bd938-mo-hinh-btls | 2.89 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | ngo-quyen | tắt | 1.28 s | 1.81 s | – | – |  |
| 5 | tran-hung-dao | tắt | 1.23 s | 1.58 s | – | – |  |
| 5 | tran-hung-dao | bật | 2.30 s | 2.93 s | 1.64 s → bd1288-coc-btls | 3.16 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 5 | quang-trung | tắt | 1.25 s | 1.83 s | – | – |  |
| 5 | quang-trung | bật | 1.65 s | 1.90 s | 1.39 s → dong-da-go-tuong | 2.90 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 5 | nguyen-trai | tắt | 1.03 s | 1.23 s | – | – |  |
| 5 | nguyen-trai | bật | 1.16 s | 1.17 s | 2.88 s → binh-ngo-hoang-viet-van-tuyen | 4.05 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 5 | ngo-quyen | tắt | 1.28 s | 2.06 s | – | – |  |
| 5 | ngo-quyen | bật | 1.34 s | 1.72 s | 3.10 s → bd938-mo-hinh-btls | 4.46 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | tran-hung-dao | bật | 1.08 s | 1.65 s | 1.36 s → bd1288-coc-btls | 2.46 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 6 | tran-hung-dao | tắt | 0.85 s | 1.27 s | – | – |  |
| 6 | quang-trung | bật | 0.90 s | 1.68 s | 1.74 s → dong-da-go-tuong | 2.66 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 6 | quang-trung | tắt | 1.03 s | 1.91 s | – | – |  |
| 6 | nguyen-trai | bật | 0.82 s | 1.20 s | 2.73 s → binh-ngo-hoang-viet-van-tuyen | 3.57 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 6 | nguyen-trai | tắt | 0.87 s | 1.24 s | – | – |  |
| 6 | ngo-quyen | bật | 1.30 s | 1.85 s | 1.90 s → bd938-mo-hinh-btls | 3.23 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | ngo-quyen | tắt | 1.23 s | 2.03 s | – | – |  |
| 7 | tran-hung-dao | tắt | 0.81 s | 1.62 s | – | – |  |
| 7 | tran-hung-dao | bật | 0.93 s | 1.74 s | 1.56 s → bd1288-coc-btls | 2.50 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 7 | quang-trung | tắt | 0.98 s | 1.61 s | – | – |  |
| 7 | quang-trung | bật | 1.04 s | 1.90 s | 2.88 s → dong-da-go-tuong | 3.94 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 7 | nguyen-trai | tắt | 1.02 s | 1.49 s | – | – |  |
| 7 | nguyen-trai | bật | 0.99 s | 1.39 s | 3.15 s → binh-ngo-hoang-viet-van-tuyen | 4.16 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 7 | ngo-quyen | tắt | 1.69 s | 2.33 s | – | – |  |
| 7 | ngo-quyen | bật | 1.22 s | 2.01 s | 1.58 s → bd938-mo-hinh-btls | 2.80 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | tran-hung-dao | bật | 0.91 s | 1.91 s | 1.95 s → bd1288-coc-btls | 2.86 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 8 | tran-hung-dao | tắt | 0.93 s | 1.44 s | – | – |  |
| 8 | quang-trung | bật | 1.09 s | 1.82 s | 1.70 s → dong-da-go-tuong | 2.83 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 8 | quang-trung | tắt | 1.08 s | 1.96 s | – | – |  |
| 8 | nguyen-trai | bật | 1.06 s | 1.29 s | 1.78 s → binh-ngo-hoang-viet-van-tuyen | 2.85 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 8 | nguyen-trai | tắt | 1.18 s | 1.55 s | – | – |  |
| 8 | ngo-quyen | bật | 1.49 s | 2.53 s | 1.35 s → bd938-mo-hinh-btls | 2.87 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | ngo-quyen | tắt | 1.20 s | 2.17 s | – | – |  |
| 9 | tran-hung-dao | tắt | 0.83 s | 1.92 s | – | – |  |
| 9 | tran-hung-dao | bật | 1.13 s | 1.94 s | 2.40 s → bd1288-coc-btls | 3.56 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 9 | quang-trung | tắt | 1.18 s | 1.78 s | – | – |  |
| 9 | quang-trung | bật | 1.17 s | 1.81 s | 2.80 s → dong-da-go-tuong | 3.98 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 9 | nguyen-trai | tắt | 1.12 s | 1.47 s | – | – |  |
| 9 | nguyen-trai | bật | 0.86 s | 1.20 s | 3.31 s → binh-ngo-hoang-viet-van-tuyen | 4.18 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 9 | ngo-quyen | tắt | 1.20 s | 2.07 s | – | – |  |
| 9 | ngo-quyen | bật | 1.23 s | 2.11 s | 2.60 s → bd938-mo-hinh-btls | 3.84 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | tran-hung-dao | bật | 1.21 s | 1.74 s | 1.67 s → bd1288-coc-btls | 2.91 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 10 | tran-hung-dao | tắt | 1.14 s | 1.91 s | – | – |  |
| 10 | quang-trung | bật | 1.04 s | 1.70 s | 1.60 s → dong-da-go-tuong | 2.65 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 10 | quang-trung | tắt | 1.13 s | 1.82 s | – | – |  |
| 10 | nguyen-trai | bật | 1.09 s | 1.28 s | 3.03 s → binh-ngo-hoang-viet-van-tuyen | 4.13 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 10 | nguyen-trai | tắt | 0.88 s | 1.20 s | – | – |  |
| 10 | ngo-quyen | bật | 1.24 s | 2.11 s | 2.22 s → bd938-mo-hinh-btls | 3.46 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | ngo-quyen | tắt | 1.10 s | 2.03 s | – | – |  |
