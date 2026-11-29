# Đo thời gian ra chữ đầu: tắt và bật minh họa bằng video (AC6, Phase 4)

- Chạy lúc: 2026-11-29T00:12:45.288Z · server: `http://localhost:3000` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat) và một lần BẬT VIDEO (đúng như trình duyệt: gửi /api/chat; khi lời thoại ra chữ đầu, hoặc sau tối đa 1,5 s, gọi /api/director có video: true rồi /api/video). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo nền Phase 3 (`eval/do-chu-dau.md`, cùng câu hỏi): trung vị TẮT 0.88 s · BẬT (đạo diễn, ảnh) 0.87 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 0.90 s | 0.86 s | 1.19 s | 0.99 s | 1.20 s | 1.03 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 0.92 s | 0.86 s | 1.00 s | 1.08 s | 1.14 s | 1.21 s | 0/0 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 0.86 s | 0.82 s | 1.04 s | 1.07 s | 1.17 s | 1.52 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 1.28 s | 1.17 s | 1.53 s | 1.26 s | 1.55 s | 1.34 s | 0/0 |
| **Tất cả** | **0.97 s** | **0.92 s** | 1.29 s | 1.21 s | 1.55 s | 1.52 s | 0/0 |

- Đạo diễn (lượt BẬT): trung vị 2.12 s, chậm nhất 3.16 s; có ảnh 39/40 lượt.
- Video (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/video trả về): trung vị 3.51 s, p90 10.57 s, chậm nhất 13.86 s; có video 39/39 lượt. Vòng 1 là lượt tìm và cắt thật; các vòng sau trùng đề bài nên lấy từ bộ nhớ đệm.
- Chênh trung vị BẬT − TẮT: -0.04 s (âm hoặc trong khoảng dao động ±0,15 s nghĩa là không chậm hơn).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Video | Lỗi |
|---|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 1.20 s | 2.27 s | – | – |  |
| 1 | tran-hung-dao | bật | 0.89 s | 1.57 s | 1.69 s → bd1288-coc-btls | 13.86 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 1 | quang-trung | tắt | 0.92 s | 1.67 s | – | – |  |
| 1 | quang-trung | bật | 0.93 s | 1.70 s | 1.65 s → dong-da-go-tuong | 10.57 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 1 | nguyen-trai | tắt | 1.02 s | 1.38 s | – | – |  |
| 1 | nguyen-trai | bật | 1.52 s | 1.75 s | 2.71 s → binh-ngo-hoang-viet-van-tuyen | 13.32 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 1 | ngo-quyen | tắt | 1.53 s | 2.58 s | – | – |  |
| 1 | ngo-quyen | bật | 1.14 s | 1.95 s | 1.24 s → bd938-mo-hinh-btls | 13.33 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | tran-hung-dao | bật | 0.86 s | 1.53 s | 2.64 s → bd1288-coc-btls | 3.50 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 2 | tran-hung-dao | tắt | 0.94 s | 2.05 s | – | – |  |
| 2 | quang-trung | bật | 0.77 s | 1.46 s | 0.78 s → none | – |  |
| 2 | quang-trung | tắt | 0.76 s | 1.39 s | – | – |  |
| 2 | nguyen-trai | bật | 0.81 s | 1.29 s | 2.74 s → binh-ngo-hoang-viet-van-tuyen | 3.55 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 2 | nguyen-trai | tắt | 1.17 s | 1.52 s | – | – |  |
| 2 | ngo-quyen | bật | 1.17 s | 1.83 s | 2.93 s → bd938-mo-hinh-btls | 4.10 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 2 | ngo-quyen | tắt | 1.15 s | 2.07 s | – | – |  |
| 3 | tran-hung-dao | tắt | 0.82 s | 1.43 s | – | – |  |
| 3 | tran-hung-dao | bật | 1.03 s | 1.52 s | 2.13 s → bd1288-coc-btls | 3.18 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 3 | quang-trung | tắt | 0.97 s | 1.65 s | – | – |  |
| 3 | quang-trung | bật | 1.21 s | 2.35 s | 2.05 s → dong-da-go-tuong | 3.26 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 3 | nguyen-trai | tắt | 0.86 s | 1.17 s | – | – |  |
| 3 | nguyen-trai | bật | 1.07 s | 1.66 s | 2.91 s → binh-ngo-hoang-viet-van-tuyen | 3.99 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 3 | ngo-quyen | tắt | 1.14 s | 2.11 s | – | – |  |
| 3 | ngo-quyen | bật | 1.26 s | 2.10 s | 1.50 s → bd938-mo-hinh-btls | 2.77 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | tran-hung-dao | bật | 0.78 s | 1.85 s | 2.73 s → bd1288-coc-btls | 3.53 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 4 | tran-hung-dao | tắt | 0.88 s | 1.38 s | – | – |  |
| 4 | quang-trung | bật | 0.86 s | 1.70 s | 1.66 s → dong-da-go-tuong | 2.56 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 4 | quang-trung | tắt | 0.85 s | 1.57 s | – | – |  |
| 4 | nguyen-trai | bật | 0.85 s | 1.32 s | 3.16 s → binh-ngo-hoang-viet-van-tuyen | 4.03 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 4 | nguyen-trai | tắt | 0.83 s | 1.39 s | – | – |  |
| 4 | ngo-quyen | bật | 1.17 s | 2.12 s | 1.45 s → bd938-mo-hinh-btls | 2.64 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 4 | ngo-quyen | tắt | 1.06 s | 1.99 s | – | – |  |
| 5 | tran-hung-dao | tắt | 1.19 s | 2.24 s | – | – |  |
| 5 | tran-hung-dao | bật | 0.72 s | 1.50 s | 2.27 s → bd1288-coc-btls | 2.99 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 5 | quang-trung | tắt | 0.96 s | 1.87 s | – | – |  |
| 5 | quang-trung | bật | 1.04 s | 1.76 s | 2.78 s → dong-da-go-tuong | 3.82 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 5 | nguyen-trai | tắt | 0.76 s | 1.25 s | – | – |  |
| 5 | nguyen-trai | bật | 0.82 s | 1.19 s | 2.72 s → binh-ngo-hoang-viet-van-tuyen | 3.55 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 5 | ngo-quyen | tắt | 1.08 s | 1.76 s | – | – |  |
| 5 | ngo-quyen | bật | 1.14 s | 2.07 s | 2.72 s → bd938-mo-hinh-btls | 3.88 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | tran-hung-dao | bật | 0.86 s | 1.59 s | 1.53 s → bd1288-coc-btls | 2.40 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 6 | tran-hung-dao | tắt | 0.79 s | 1.70 s | – | – |  |
| 6 | quang-trung | bật | 0.93 s | 1.73 s | 2.12 s → dong-da-go-tuong | 3.08 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 6 | quang-trung | tắt | 0.91 s | 1.59 s | – | – |  |
| 6 | nguyen-trai | bật | 0.92 s | 1.19 s | 2.63 s → binh-ngo-hoang-viet-van-tuyen | 3.57 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 6 | nguyen-trai | tắt | 0.75 s | 1.23 s | – | – |  |
| 6 | ngo-quyen | bật | 1.04 s | 2.08 s | 1.52 s → bd938-mo-hinh-btls | 2.58 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 6 | ngo-quyen | tắt | 1.31 s | 2.20 s | – | – |  |
| 7 | tran-hung-dao | tắt | 1.05 s | 2.11 s | – | – |  |
| 7 | tran-hung-dao | bật | 0.93 s | 1.44 s | 1.37 s → bd1288-coc-btls | 2.31 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 7 | quang-trung | tắt | 0.92 s | 1.69 s | – | – |  |
| 7 | quang-trung | bật | 0.82 s | 1.53 s | 2.80 s → dong-da-go-tuong | 3.64 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 7 | nguyen-trai | tắt | 0.86 s | 1.25 s | – | – |  |
| 7 | nguyen-trai | bật | 0.76 s | 1.12 s | 2.83 s → binh-ngo-hoang-viet-van-tuyen | 3.60 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 7 | ngo-quyen | tắt | 1.29 s | 2.20 s | – | – |  |
| 7 | ngo-quyen | bật | 1.08 s | 2.15 s | 1.06 s → bd938-mo-hinh-btls | 2.15 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | tran-hung-dao | bật | 0.81 s | 1.54 s | 1.53 s → bd1288-coc-btls | 2.34 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 8 | tran-hung-dao | tắt | 0.90 s | 1.42 s | – | – |  |
| 8 | quang-trung | bật | 0.84 s | 1.60 s | 1.78 s → dong-da-go-tuong | 2.63 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 8 | quang-trung | tắt | 0.93 s | 1.63 s | – | – |  |
| 8 | nguyen-trai | bật | 0.85 s | 1.38 s | 2.70 s → binh-ngo-hoang-viet-van-tuyen | 3.57 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 8 | nguyen-trai | tắt | 1.04 s | 1.24 s | – | – |  |
| 8 | ngo-quyen | bật | 1.25 s | 2.24 s | 2.67 s → bd938-mo-hinh-btls | 3.93 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 8 | ngo-quyen | tắt | 1.28 s | 2.05 s | – | – |  |
| 9 | tran-hung-dao | tắt | 0.86 s | 1.77 s | – | – |  |
| 9 | tran-hung-dao | bật | 0.92 s | 1.69 s | 1.64 s → bd1288-coc-btls | 2.56 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 9 | quang-trung | tắt | 1.14 s | 2.00 s | – | – |  |
| 9 | quang-trung | bật | 0.83 s | 1.69 s | 1.96 s → dong-da-go-tuong | 2.80 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 9 | nguyen-trai | tắt | 1.01 s | 1.49 s | – | – |  |
| 9 | nguyen-trai | bật | 0.78 s | 1.17 s | 2.98 s → binh-ngo-hoang-viet-van-tuyen | 3.78 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 9 | ngo-quyen | tắt | 1.35 s | 2.26 s | – | – |  |
| 9 | ngo-quyen | bật | 1.34 s | 1.88 s | 1.36 s → bd938-mo-hinh-btls | 2.73 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | tran-hung-dao | bật | 0.99 s | 2.18 s | 1.59 s → bd1288-coc-btls | 2.59 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 10 | tran-hung-dao | tắt | 1.14 s | 1.95 s | – | – |  |
| 10 | quang-trung | bật | 1.08 s | 1.80 s | 1.74 s → dong-da-go-tuong | 2.83 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 10 | quang-trung | tắt | 1.00 s | 1.58 s | – | – |  |
| 10 | nguyen-trai | bật | 0.80 s | 1.20 s | 2.71 s → binh-ngo-hoang-viet-van-tuyen | 3.51 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 10 | nguyen-trai | tắt | 0.96 s | 1.45 s | – | – |  |
| 10 | ngo-quyen | bật | 1.18 s | 1.95 s | 2.52 s → bd938-mo-hinh-btls | 3.72 s → Ft3d01NTK2M 285–344s (dung-lai) |  |
| 10 | ngo-quyen | tắt | 1.55 s | 2.21 s | – | – |  |
