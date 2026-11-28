# Đo thời gian ra chữ đầu: tắt và bật minh họa bằng video (AC6, Phase 4)

- Chạy lúc: 2026-11-28T09:37:23.222Z · server: `http://localhost:3000` (bản build `npm run build && npm start`) · 10 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat) và một lần BẬT VIDEO (đúng như trình duyệt: gửi /api/chat; khi lời thoại ra chữ đầu, hoặc sau tối đa 1,5 s, gọi /api/director có video: true rồi /api/video). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.
- Số đo nền Phase 3 (`eval/do-chu-dau.md`, cùng câu hỏi): trung vị TẮT 0.88 s · BẬT (đạo diễn, ảnh) 0.87 s.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Ngài kể cho tôi nghe trận Bạch Đằng năm 1288. | 1.04 s | 0.95 s | 1.12 s | 1.12 s | 1.49 s | 2.09 s | 0/0 |
| quang-trung: Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa. | 0.98 s | 0.87 s | 1.16 s | 1.30 s | 1.27 s | 1.30 s | 0/1 |
| nguyen-trai: Bình Ngô đại cáo được viết khi nào và để làm gì? | 1.04 s | 0.90 s | 1.29 s | 1.62 s | 1.36 s | 1.69 s | 0/0 |
| ngo-quyen: Ngài kể trận Bạch Đằng năm 938 đi. | 1.03 s | 0.87 s | 1.24 s | 1.20 s | 1.41 s | 1.20 s | 0/1 |
| **Tất cả** | **1.04 s** | **0.90 s** | 1.27 s | 1.30 s | 1.49 s | 2.09 s | 0/2 |

- Đạo diễn (lượt BẬT): trung vị 2.43 s, chậm nhất 4.48 s; có ảnh 37/40 lượt.
- Video (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/video trả về): trung vị 3.62 s, p90 11.53 s, chậm nhất 23.19 s; có video 37/37 lượt. Vòng 1 là lượt tìm và cắt thật; các vòng sau trùng đề bài nên lấy từ bộ nhớ đệm.
- Chênh trung vị BẬT − TẮT: -0.14 s (âm hoặc trong khoảng dao động ±0,15 s nghĩa là không chậm hơn).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Video | Lỗi |
|---|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 1.49 s | 2.35 s | – | – |  |
| 1 | tran-hung-dao | bật | 1.02 s | 1.62 s | 2.03 s → bd1288-coc-btls | 23.19 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 1 | quang-trung | tắt | 1.07 s | 1.77 s | – | – |  |
| 1 | quang-trung | bật | 0.81 s | 1.62 s | 2.72 s → dong-da-go-tuong | 11.74 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 1 | nguyen-trai | tắt | 1.29 s | 1.94 s | – | – |  |
| 1 | nguyen-trai | bật | 1.69 s | 2.14 s | 3.40 s → binh-ngo-hoang-viet-van-tuyen | 11.53 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 1 | ngo-quyen | tắt | 1.05 s | 2.04 s | – | – |  |
| 1 | ngo-quyen | bật | 0.87 s | 1.61 s | 1.93 s → bd938-mo-hinh-btls | 15.26 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 2 | tran-hung-dao | bật | 0.99 s | 1.56 s | 3.15 s → bd1288-coc-btls | 4.16 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 2 | tran-hung-dao | tắt | 1.08 s | 1.86 s | – | – |  |
| 2 | quang-trung | bật | 1.00 s | 1.62 s | 1.88 s → dong-da-go-tuong | 2.90 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 2 | quang-trung | tắt | 0.87 s | 1.59 s | – | – |  |
| 2 | nguyen-trai | bật | 1.20 s | 1.58 s | 2.76 s → binh-ngo-hoang-viet-van-tuyen | 3.98 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 2 | nguyen-trai | tắt | 1.04 s | 1.26 s | – | – |  |
| 2 | ngo-quyen | bật | 0.80 s | 1.84 s | 2.43 s → bd938-mo-hinh-btls | 3.25 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 2 | ngo-quyen | tắt | 0.92 s | 1.92 s | – | – |  |
| 3 | tran-hung-dao | tắt | 0.95 s | 1.95 s | – | – |  |
| 3 | tran-hung-dao | bật | 0.84 s | 1.55 s | 1.75 s → bd1288-coc-btls | 2.60 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 3 | quang-trung | tắt | 1.27 s | 2.70 s | – | – |  |
| 3 | quang-trung | bật | 0.74 s | 1.51 s | 3.05 s → dong-da-go-tuong | 3.80 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 3 | nguyen-trai | tắt | 1.36 s | 1.81 s | – | – |  |
| 3 | nguyen-trai | bật | 0.75 s | 1.10 s | 2.42 s → binh-ngo-hoang-viet-van-tuyen | 3.18 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 3 | ngo-quyen | tắt | 1.41 s | 2.88 s | – | – |  |
| 3 | ngo-quyen | bật | 0.82 s | 1.40 s | 2.71 s → bd938-mo-hinh-btls | 3.55 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 4 | tran-hung-dao | bật | 0.94 s | 1.91 s | 2.24 s → bd1288-coc-btls | 3.19 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 4 | tran-hung-dao | tắt | 0.88 s | 1.68 s | – | – |  |
| 4 | quang-trung | bật | 1.20 s | – | 1.41 s → dong-da-go-tuong | 2.63 s → rUZ9NkpgDuM 593–643s (hoat-hinh) | INTERRUPTED |
| 4 | quang-trung | tắt | 0.76 s | 1.55 s | – | – |  |
| 4 | nguyen-trai | bật | 0.68 s | 1.12 s | 1.81 s → binh-ngo-hoang-viet-van-tuyen | 2.51 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 4 | nguyen-trai | tắt | 0.87 s | 1.11 s | – | – |  |
| 4 | ngo-quyen | bật | 0.89 s | 1.91 s | 1.37 s → none | – |  |
| 4 | ngo-quyen | tắt | 0.85 s | 1.78 s | – | – |  |
| 5 | tran-hung-dao | tắt | 1.04 s | 1.90 s | – | – |  |
| 5 | tran-hung-dao | bật | 0.98 s | 1.94 s | 1.30 s → none | – |  |
| 5 | quang-trung | tắt | 0.98 s | 2.02 s | – | – |  |
| 5 | quang-trung | bật | 0.83 s | 1.79 s | 2.77 s → dong-da-go-tuong | 3.62 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 5 | nguyen-trai | tắt | 1.27 s | 1.67 s | – | – |  |
| 5 | nguyen-trai | bật | 0.90 s | 1.48 s | 4.48 s → binh-ngo-hoang-viet-van-tuyen | 5.38 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 5 | ngo-quyen | tắt | 1.00 s | 1.97 s | – | – |  |
| 5 | ngo-quyen | bật | 0.86 s | 1.93 s | 2.78 s → bd938-mo-hinh-btls | 3.65 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 6 | tran-hung-dao | bật | 0.93 s | 2.30 s | 3.56 s → bd1288-coc-btls | 4.51 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 6 | tran-hung-dao | tắt | 0.76 s | 1.34 s | – | – |  |
| 6 | quang-trung | bật | 1.23 s | 1.94 s | 2.00 s → dong-da-go-tuong | 3.24 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 6 | quang-trung | tắt | 0.88 s | 1.65 s | – | – |  |
| 6 | nguyen-trai | bật | 1.01 s | 1.35 s | 1.46 s → none | – |  |
| 6 | nguyen-trai | tắt | 1.05 s | 1.20 s | – | – |  |
| 6 | ngo-quyen | bật | 0.89 s | 2.15 s | 2.95 s → bd938-mo-hinh-btls | 3.85 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 6 | ngo-quyen | tắt | 1.04 s | 2.03 s | – | – |  |
| 7 | tran-hung-dao | tắt | 1.11 s | 1.66 s | – | – |  |
| 7 | tran-hung-dao | bật | 2.09 s | 2.94 s | 1.68 s → bd1288-coc-btls | 3.20 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 7 | quang-trung | tắt | 1.16 s | 1.81 s | – | – |  |
| 7 | quang-trung | bật | 0.87 s | 1.75 s | 3.84 s → dong-da-go-tuong | 4.72 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 7 | nguyen-trai | tắt | 1.03 s | 1.24 s | – | – |  |
| 7 | nguyen-trai | bật | 0.78 s | 1.06 s | 2.70 s → binh-ngo-hoang-viet-van-tuyen | 3.48 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 7 | ngo-quyen | tắt | 1.24 s | 2.13 s | – | – |  |
| 7 | ngo-quyen | bật | 1.19 s | 1.87 s | 1.88 s → bd938-mo-hinh-btls | 3.07 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 8 | tran-hung-dao | bật | 0.93 s | 1.70 s | 1.92 s → bd1288-coc-btls | 2.87 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 8 | tran-hung-dao | tắt | 1.12 s | 1.91 s | – | – |  |
| 8 | quang-trung | bật | 0.82 s | 1.70 s | 2.37 s → dong-da-go-tuong | 3.21 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 8 | quang-trung | tắt | 0.80 s | 1.95 s | – | – |  |
| 8 | nguyen-trai | bật | 0.90 s | 1.24 s | 2.84 s → binh-ngo-hoang-viet-van-tuyen | 3.75 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 8 | nguyen-trai | tắt | 1.17 s | 1.42 s | – | – |  |
| 8 | ngo-quyen | bật | 0.82 s | 1.77 s | 3.06 s → bd938-mo-hinh-btls | 3.89 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 8 | ngo-quyen | tắt | 0.80 s | 1.85 s | – | – |  |
| 9 | tran-hung-dao | tắt | 0.79 s | 2.40 s | – | – |  |
| 9 | tran-hung-dao | bật | 0.95 s | 1.87 s | 3.29 s → bd1288-coc-btls | 4.26 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 9 | quang-trung | tắt | 1.04 s | 1.82 s | – | – |  |
| 9 | quang-trung | bật | 1.09 s | 2.11 s | 2.17 s → dong-da-go-tuong | 3.27 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 9 | nguyen-trai | tắt | 0.77 s | 1.08 s | – | – |  |
| 9 | nguyen-trai | bật | 1.62 s | 1.93 s | 2.58 s → binh-ngo-hoang-viet-van-tuyen | 4.10 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 9 | ngo-quyen | tắt | 1.07 s | 1.91 s | – | – |  |
| 9 | ngo-quyen | bật | 1.20 s | 2.06 s | 2.22 s → bd938-mo-hinh-btls | 3.45 s → Ft3d01NTK2M 248–338s (dung-lai) |  |
| 10 | tran-hung-dao | bật | 1.12 s | 1.79 s | 2.83 s → bd1288-coc-btls | 3.97 s → ugnUEfyLu3Y 330–396s (hoat-hinh) |  |
| 10 | tran-hung-dao | tắt | 1.11 s | 1.90 s | – | – |  |
| 10 | quang-trung | bật | 1.30 s | 1.85 s | 2.73 s → dong-da-go-tuong | 4.04 s → rUZ9NkpgDuM 593–643s (hoat-hinh) |  |
| 10 | quang-trung | tắt | 1.04 s | 1.83 s | – | – |  |
| 10 | nguyen-trai | bật | 0.75 s | 1.41 s | 2.83 s → binh-ngo-hoang-viet-van-tuyen | 3.58 s → 9tCFzkGYaEg 14–62s (hoat-hinh) |  |
| 10 | nguyen-trai | tắt | 0.87 s | 1.35 s | – | – |  |
| 10 | ngo-quyen | bật | 0.97 s | – | 1.93 s → bd938-mo-hinh-btls | 2.91 s → Ft3d01NTK2M 248–338s (dung-lai) | INTERRUPTED |
| 10 | ngo-quyen | tắt | 1.03 s | 2.34 s | – | – |  |
