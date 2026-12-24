# Số đo Phase 12 (24/12/2026, trước khi merge Phase 11)

Hai bản build production chạy cùng máy, cùng khóa Gemini: `main` (`2d30090`) ở cổng 3002, Phase 12 ở cổng 3001 với Postgres thật chạy ở máy.

## Chữ đầu (AC4, ngưỡng: không chậm hơn `main` quá 10%)

`BASE_URL_OFF=http://localhost:3002 DO_CHU_DAU_LAN=5 npm run do:chu-dau`, 4 câu × 5 vòng × 2 bản, thứ tự đảo mỗi vòng.

| | `main` | Phase 12 |
|---|---|---|
| Trung vị chữ đầu | 1,01 s | 0,92 s |

Chênh lệch nằm trong mức dao động của Gemini (có câu mất hơn 4 s ở cả hai bản). API AI chỉ kiểm chữ ký cookie, lịch sử lưu bằng request riêng sau khi lượt đã xong.

## Lighthouse mobile của `/` (AC8, ngưỡng: không thấp hơn quá 3 điểm)

7 lượt mỗi bản, xen kẽ, máy không chạy việc khác.

| | `main` | Phase 12 |
|---|---|---|
| Performance, trung vị | 70 (66–82) | 71 (68–86) |
| Accessibility | 100 | 100 |
| CLS, cao nhất | 0 | 0 |
| JS trang chủ, nén gzip | 203 KB | 210 KB |

Lần đo đầu (Phase 12 thấp hơn 10 điểm) có việc khác chạy cùng lúc, và khi đó thanh trên cùng kéo cả mã lịch sử, góp ý, cài đặt vào trang chủ (225 KB). Đã tách các phần này ra tải khi cần rồi đo lại.

## Đo lại sau khi chuyển lịch sử về máy người dùng và merge Phase 11

Lighthouse mobile của `/`, 5 lượt mỗi bản, xen kẽ, `main` là `be9e1a1`.

| | `main` | Phase 12 |
|---|---|---|
| Performance, trung vị | 70 (65–79) | 78 (69–84) |
| Accessibility | 100 | 100 |
| CLS, cao nhất | 0 | 0 |
| JS trang chủ, nén gzip | 203 KB | 211 KB |

Chữ đầu không đo lại: luồng chat không gọi thêm API nào, máy chủ vẫn chỉ kiểm chữ ký cookie.
