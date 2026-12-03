# Đo thời gian ra chữ đầu: tắt và bật phần vẽ tranh AI (AC4, Phase 5)

- Chạy lúc: 2026-12-03T03:01:43.380Z · server BẬT: `http://localhost:3000` · server TẮT (`PAINTING_ENABLED=false`): `http://localhost:3001` · 5 vòng mỗi câu
- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau sang hai server trên cùng máy — TẮT (`PAINTING_ENABLED=false`) và BẬT (`PAINTING_ENABLED=true`), cả hai đều chạy đủ luồng trình duyệt (`/api/chat`, chờ chữ đầu tối đa 1,5 s → `/api/director` → `/api/painting` nếu có). Thứ tự đảo nhau mỗi vòng.

| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |
|---|---|---|---|---|---|---|---|
| tran-hung-dao: Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào? | 0.84 s | 0.79 s | 0.95 s | 1.08 s | 0.95 s | 1.08 s | 0/0 |
| quang-trung: Kinh đô Phượng Hoàng Trung Đô mà bệ hạ cho xây ở Nghệ An trông ra sao? | 0.91 s | 0.68 s | 1.04 s | 0.85 s | 1.04 s | 0.85 s | 0/0 |
| nguyen-trai: Trận phục kích giặc Minh ở ải Chi Lăng năm 1427 diễn ra ra sao? | 0.67 s | 0.74 s | 0.80 s | 0.86 s | 0.80 s | 0.86 s | 0/0 |
| ngo-quyen: Khi Kiều Công Tiễn làm phản ở thành Đại La, ngài kéo quân từ Ái Châu ra đánh thế nào? | 0.76 s | 0.80 s | 0.84 s | 0.90 s | 0.84 s | 0.90 s | 0/0 |
| **Tất cả** | **0.76 s** | **0.74 s** | 0.95 s | 0.86 s | 1.04 s | 1.08 s | 0/0 |

- Đạo diễn (lượt BẬT): trung vị 1.33 s, chậm nhất 2.56 s; có ảnh 0/40 lượt.
- Tranh AI (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/painting trả về): trung vị 2.21 s, p90 2.55 s, chậm nhất 3.32 s; có tranh 20/20 lượt.
- Chênh trung vị BẬT − TẮT: -0.02 s (ngưỡng AC4 Phase 5: ≤ 0,10 s).

## Từng lần đo

| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn | Tranh AI | Lỗi |
|---|---|---|---|---|---|---|---|
| 1 | tran-hung-dao | tắt | 0.89 s | 2.11 s | 0.91 s → none | – |  |
| 1 | tran-hung-dao | bật | 0.79 s | 1.78 s | 1.33 s → none | 2.13 s → 3609ac07bb14f1f090b62105 |  |
| 1 | quang-trung | tắt | 0.73 s | 1.61 s | 1.08 s → none | – |  |
| 1 | quang-trung | bật | 0.85 s | 1.66 s | 1.33 s → none | 2.19 s → c673920c74a297d239695727 |  |
| 1 | nguyen-trai | tắt | 0.67 s | 1.69 s | 1.00 s → none | – |  |
| 1 | nguyen-trai | bật | 0.79 s | 1.83 s | 1.44 s → none | 2.24 s → 51175aa9856a105d521f7f4f |  |
| 1 | ngo-quyen | tắt | 0.73 s | 1.85 s | 0.97 s → none | – |  |
| 1 | ngo-quyen | bật | 0.85 s | 1.57 s | 1.35 s → none | 2.21 s → ef056b5d731de56d19e3a466 |  |
| 2 | tran-hung-dao | bật | 0.55 s | 1.34 s | 1.40 s → none | 1.97 s → 3609ac07bb14f1f090b62105 |  |
| 2 | tran-hung-dao | tắt | 0.95 s | 1.48 s | 1.32 s → none | – |  |
| 2 | quang-trung | bật | 0.79 s | 1.91 s | 1.75 s → none | 2.55 s → c673920c74a297d239695727 |  |
| 2 | quang-trung | tắt | 1.01 s | 1.61 s | 1.81 s → none | – |  |
| 2 | nguyen-trai | bật | 0.74 s | 1.56 s | 2.56 s → none | 3.32 s → 51175aa9856a105d521f7f4f |  |
| 2 | nguyen-trai | tắt | 0.64 s | 1.74 s | 1.36 s → none | – |  |
| 2 | ngo-quyen | bật | 0.90 s | 1.92 s | 1.46 s → none | 2.36 s → ef056b5d731de56d19e3a466 |  |
| 2 | ngo-quyen | tắt | 0.74 s | 1.47 s | 0.84 s → none | – |  |
| 3 | tran-hung-dao | tắt | 0.59 s | 1.51 s | 0.95 s → none | – |  |
| 3 | tran-hung-dao | bật | 0.82 s | 2.05 s | 1.85 s → none | 2.69 s → 3609ac07bb14f1f090b62105 |  |
| 3 | quang-trung | tắt | 0.75 s | 1.46 s | 1.19 s → none | – |  |
| 3 | quang-trung | bật | 0.68 s | 1.46 s | 1.39 s → none | 2.08 s → c673920c74a297d239695727 |  |
| 3 | nguyen-trai | tắt | 0.63 s | 1.46 s | 1.03 s → none | – |  |
| 3 | nguyen-trai | bật | 0.65 s | 1.77 s | 1.33 s → none | 1.99 s → 51175aa9856a105d521f7f4f |  |
| 3 | ngo-quyen | tắt | 0.76 s | 1.86 s | 1.03 s → none | – |  |
| 3 | ngo-quyen | bật | 0.66 s | 1.66 s | 1.62 s → none | 2.30 s → ef056b5d731de56d19e3a466 |  |
| 4 | tran-hung-dao | bật | 0.62 s | 1.54 s | 1.12 s → none | 1.75 s → 3609ac07bb14f1f090b62105 |  |
| 4 | tran-hung-dao | tắt | 0.84 s | 1.97 s | 1.35 s → none | – |  |
| 4 | quang-trung | bật | 0.65 s | 1.34 s | 1.55 s → none | 2.21 s → c673920c74a297d239695727 |  |
| 4 | quang-trung | tắt | 0.91 s | 1.61 s | 1.02 s → none | – |  |
| 4 | nguyen-trai | bật | 0.68 s | 1.87 s | 1.61 s → none | 2.31 s → 51175aa9856a105d521f7f4f |  |
| 4 | nguyen-trai | tắt | 0.80 s | 1.72 s | 0.87 s → none | – |  |
| 4 | ngo-quyen | bật | 0.65 s | 1.50 s | 1.38 s → none | 2.05 s → ef056b5d731de56d19e3a466 |  |
| 4 | ngo-quyen | tắt | 0.77 s | 1.82 s | 1.13 s → none | – |  |
| 5 | tran-hung-dao | tắt | 0.76 s | 1.88 s | 0.82 s → none | – |  |
| 5 | tran-hung-dao | bật | 1.08 s | 2.16 s | 1.30 s → none | 2.39 s → 3609ac07bb14f1f090b62105 |  |
| 5 | quang-trung | tắt | 1.04 s | 1.78 s | 1.01 s → none | – |  |
| 5 | quang-trung | bật | 0.68 s | 1.60 s | 1.39 s → none | 2.09 s → c673920c74a297d239695727 |  |
| 5 | nguyen-trai | tắt | 0.76 s | 1.68 s | 1.12 s → none | – |  |
| 5 | nguyen-trai | bật | 0.86 s | 1.85 s | 1.43 s → none | 2.30 s → 51175aa9856a105d521f7f4f |  |
| 5 | ngo-quyen | tắt | 0.84 s | 1.64 s | 0.98 s → none | – |  |
| 5 | ngo-quyen | bật | 0.80 s | 1.87 s | 1.40 s → none | 2.22 s → ef056b5d731de56d19e3a466 |  |
