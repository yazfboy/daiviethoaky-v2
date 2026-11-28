# Đo thời gian ra chữ đầu: tắt và bật minh họa bằng video (AC6, Phase 4)

- Chạy lúc: 2026-11-28T14:34:46.400Z · server: `http://localhost:3000` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat) và một lần BẬT VIDEO (đúng như trình duyệt: gửi /api/chat; khi lời thoại ra chữ đầu, hoặc sau tối đa 1,5 s, gọi /api/director có video: true rồi /api/video). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo nền Phase 3 (`eval/do-chu-dau.md`, cùng câu hỏi): trung vị TẮT 0.88 s · BẬT (đạo diễn, ảnh) 0.87 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 0.94 s | 0.92 s | 1.14 s | 1.03 s | 1.80 s | 1.03 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 0.94 s | 0.81 s | 1.05 s | 1.03 s | 1.24 s | 1.05 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 0.83 s | 0.97 s | 1.03 s | 1.24 s | 1.04 s | 1.67 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 0.87 s | 0.81 s | 1.12 s | 1.05 s | 1.28 s | 1.81 s | 0/0 |
| **Tất cả** | **0.92 s** | **0.92 s** | 1.12 s | 1.07 s | 1.80 s | 1.81 s | 0/0 |

- Đạo diễn (lượt BẬT): trung vị 2.68 s, chậm nhất 3.42 s; có ảnh 38/40 lượt.
- Video (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/video trả về): trung vị 3.63 s, p90 12.59 s, chậm nhất 15.91 s; có video 38/38 lượt. Vòng 1 là lượt tìm và cắt thật; các vòng sau trùng đề bài nên lấy từ bộ nhớ đệm.
- Chênh trung vị BẬT − TẮT: 0.01 s (âm hoặc trong khoảng dao động ±0,15 s nghĩa là không chậm hơn).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Video | Lỗi |
|---|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 1.80 s | 2.37 s | – | – |  |
| 1 | tran-hung-dao | bật | 0.91 s | 1.62 s | 1.50 s → bd1288-coc-btls | 15.20 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 1 | quang-trung | tắt | 1.03 s | 1.59 s | – | – |  |
| 1 | quang-trung | bật | 0.81 s | 1.53 s | 2.56 s → dong-da-go-tuong | 15.91 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 1 | nguyen-trai | tắt | 0.83 s | 1.30 s | – | – |  |
| 1 | nguyen-trai | bật | 1.67 s | 2.04 s | 2.87 s → binh-ngo-hoang-viet-van-tuyen | 13.63 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 1 | ngo-quyen | tắt | 0.70 s | 1.72 s | – | – |  |
| 1 | ngo-quyen | bật | 0.72 s | 1.70 s | 2.24 s → bd938-mo-hinh-btls | 12.59 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | tran-hung-dao | bật | 0.92 s | 1.94 s | 2.88 s → bd1288-coc-btls | 3.84 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 2 | tran-hung-dao | tắt | 1.02 s | 1.40 s | – | – |  |
| 2 | quang-trung | bật | 0.80 s | 1.83 s | 1.64 s → dong-da-go-tuong | 2.47 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 2 | quang-trung | tắt | 0.98 s | 1.62 s | – | – |  |
| 2 | nguyen-trai | bật | 1.24 s | 1.50 s | 1.94 s → binh-ngo-hoang-viet-van-tuyen | 3.19 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 2 | nguyen-trai | tắt | 0.74 s | 1.00 s | – | – |  |
| 2 | ngo-quyen | bật | 0.72 s | 1.77 s | 1.82 s → bd938-mo-hinh-btls | 2.57 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | ngo-quyen | tắt | 1.12 s | 2.09 s | – | – |  |
| 3 | tran-hung-dao | tắt | 0.92 s | 1.53 s | – | – |  |
| 3 | tran-hung-dao | bật | 0.93 s | 1.48 s | 2.68 s → bd1288-coc-btls | 3.63 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 3 | quang-trung | tắt | 1.05 s | 1.68 s | – | – |  |
| 3 | quang-trung | bật | 0.77 s | 1.76 s | 2.91 s → dong-da-go-tuong | 3.69 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 3 | nguyen-trai | tắt | 0.75 s | 1.17 s | – | – |  |
| 3 | nguyen-trai | bật | 0.84 s | 0.86 s | 3.04 s → binh-ngo-hoang-viet-van-tuyen | 3.88 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 3 | ngo-quyen | tắt | 0.97 s | 1.55 s | – | – |  |
| 3 | ngo-quyen | bật | 0.76 s | 1.50 s | 2.71 s → bd938-mo-hinh-btls | 3.48 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | tran-hung-dao | bật | 0.81 s | 1.74 s | 2.97 s → bd1288-coc-btls | 3.78 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 4 | tran-hung-dao | tắt | 0.84 s | 1.75 s | – | – |  |
| 4 | quang-trung | bật | 0.85 s | 1.48 s | 2.77 s → dong-da-go-tuong | 3.63 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 4 | quang-trung | tắt | 0.94 s | 1.39 s | – | – |  |
| 4 | nguyen-trai | bật | 0.75 s | 1.17 s | 2.60 s → binh-ngo-hoang-viet-van-tuyen | 3.37 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 4 | nguyen-trai | tắt | 0.81 s | 1.18 s | – | – |  |
| 4 | ngo-quyen | bật | 0.93 s | 1.87 s | 2.85 s → bd938-mo-hinh-btls | 3.80 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | ngo-quyen | tắt | 0.78 s | 2.48 s | – | – |  |
| 5 | tran-hung-dao | tắt | 0.79 s | 1.96 s | – | – |  |
| 5 | tran-hung-dao | bật | 0.84 s | 1.31 s | 2.30 s → bd1288-coc-btls | 3.15 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 5 | quang-trung | tắt | 0.71 s | 1.50 s | – | – |  |
| 5 | quang-trung | bật | 0.68 s | 1.40 s | 2.80 s → dong-da-go-tuong | 3.49 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 5 | nguyen-trai | tắt | 0.90 s | 1.18 s | – | – |  |
| 5 | nguyen-trai | bật | 1.07 s | 1.57 s | 2.75 s → binh-ngo-hoang-viet-van-tuyen | 3.84 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 5 | ngo-quyen | tắt | 0.87 s | 1.88 s | – | – |  |
| 5 | ngo-quyen | bật | 1.81 s | 2.73 s | 2.71 s → bd938-mo-hinh-btls | 4.22 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | tran-hung-dao | bật | 0.94 s | 1.75 s | 2.39 s → bd1288-coc-btls | 3.35 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 6 | tran-hung-dao | tắt | 1.03 s | 1.89 s | – | – |  |
| 6 | quang-trung | bật | 1.03 s | 1.96 s | 3.13 s → dong-da-go-tuong | 4.17 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 6 | quang-trung | tắt | 0.74 s | 1.84 s | – | – |  |
| 6 | nguyen-trai | bật | 0.94 s | 1.17 s | 2.99 s → binh-ngo-hoang-viet-van-tuyen | 3.94 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 6 | nguyen-trai | tắt | 1.04 s | 1.43 s | – | – |  |
| 6 | ngo-quyen | bật | 0.85 s | 1.47 s | 3.07 s → bd938-mo-hinh-btls | 3.95 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | ngo-quyen | tắt | 1.07 s | 2.15 s | – | – |  |
| 7 | tran-hung-dao | tắt | 0.93 s | 1.79 s | – | – |  |
| 7 | tran-hung-dao | bật | 0.96 s | 1.46 s | 3.03 s → bd1288-coc-btls | 4.00 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 7 | quang-trung | tắt | 0.74 s | 1.67 s | – | – |  |
| 7 | quang-trung | bật | 1.02 s | 1.56 s | 2.36 s → dong-da-go-tuong | 3.39 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 7 | nguyen-trai | tắt | 0.83 s | 1.39 s | – | – |  |
| 7 | nguyen-trai | bật | 0.99 s | 1.23 s | 2.34 s → none | – |  |
| 7 | ngo-quyen | tắt | 0.80 s | 1.85 s | – | – |  |
| 7 | ngo-quyen | bật | 0.79 s | 1.67 s | 2.53 s → bd938-mo-hinh-btls | 3.33 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | tran-hung-dao | bật | 0.75 s | 1.55 s | 2.31 s → bd1288-coc-btls | 3.07 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 8 | tran-hung-dao | tắt | 1.09 s | 1.83 s | – | – |  |
| 8 | quang-trung | bật | 1.05 s | 1.86 s | 2.70 s → dong-da-go-tuong | 3.76 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 8 | quang-trung | tắt | 1.00 s | 1.69 s | – | – |  |
| 8 | nguyen-trai | bật | 1.09 s | 1.23 s | 2.90 s → binh-ngo-hoang-viet-van-tuyen | 4.02 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 8 | nguyen-trai | tắt | 0.90 s | 1.44 s | – | – |  |
| 8 | ngo-quyen | bật | 0.81 s | 1.67 s | 2.87 s → bd938-mo-hinh-btls | 3.70 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | ngo-quyen | tắt | 1.03 s | 1.66 s | – | – |  |
| 9 | tran-hung-dao | tắt | 0.94 s | 1.79 s | – | – |  |
| 9 | tran-hung-dao | bật | 1.03 s | 1.76 s | 1.69 s → bd1288-coc-btls | 2.74 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 9 | quang-trung | tắt | 0.80 s | 1.79 s | – | – |  |
| 9 | quang-trung | bật | 0.72 s | 1.48 s | 1.98 s → dong-da-go-tuong | 2.72 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 9 | nguyen-trai | tắt | 1.03 s | 1.42 s | – | – |  |
| 9 | nguyen-trai | bật | 0.78 s | 1.08 s | 3.42 s → none | – |  |
| 9 | ngo-quyen | tắt | 1.28 s | 1.79 s | – | – |  |
| 9 | ngo-quyen | bật | 1.05 s | 1.68 s | 1.72 s → bd938-mo-hinh-btls | 2.79 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | tran-hung-dao | bật | 1.03 s | 1.85 s | 1.25 s → bd1288-coc-btls | 2.29 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 10 | tran-hung-dao | tắt | 1.14 s | 1.46 s | – | – |  |
| 10 | quang-trung | bật | 0.93 s | 1.77 s | 2.05 s → dong-da-go-tuong | 3.00 s → rUZ9NkpgDuM 593–643s (dung-lai) |  |
| 10 | quang-trung | tắt | 1.24 s | 2.04 s | – | – |  |
| 10 | nguyen-trai | bật | 0.97 s | 1.13 s | 2.88 s → binh-ngo-hoang-viet-van-tuyen | 3.86 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 10 | nguyen-trai | tắt | 0.72 s | 1.28 s | – | – |  |
| 10 | ngo-quyen | bật | 0.94 s | 1.71 s | 1.99 s → bd938-mo-hinh-btls | 2.93 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | ngo-quyen | tắt | 0.83 s | 1.92 s | – | – |  |
