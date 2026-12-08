# Phase 9: kết quả Coder tự chạy AC (08/12/2026)

Máy đo: Windows 11, GPU Intel UHD 630, Chrome headless có GPU, bản build production ở localhost. Chưa thử điện thoại thật, Safari, Firefox.

| AC | Kết quả |
|---|---|
| AC1 | Logo ở intro, cổng github.io, đầu trang chủ, đầu màn chat (từ 640 px), favicon (đầu rồng rút gọn). Cổng chỉ lên github.io khi merge vào `main` |
| AC2 | Từ lúc logo hiện tới khi vào màn chính: 4,5–4,7 s. Bấm chuột hay phím: 0,16 s. Tải lại cùng phiên: bỏ qua intro |
| AC3 | Vào trò chuyện 0,84–1,14 s (4 nhân vật x 4 cỡ màn), gõ được ngay. Về màn chính dùng chuyển cảnh cũ |
| AC4 | Không intro, không tạo khung vẽ rồng, đổi trang tức thì |
| AC5, AC6 | Xem `docs/chan-dung.md`. Hình trận đánh ở thẻ nhân vật chuyển xuống chỗ ấn tên cũ, nhường giữa thẻ cho chân dung |
| AC7 | Lighthouse mobile, 3 lần mỗi trang: trang chủ 91/100, màn chat 91–92/100, CLS 0. Hình mới 492 KB. Chữ đầu: trung vị 0,94 s so với 1,18 s của Phase 8 (3 vòng, Gemini chập chờn ở cả hai bản, xem `do-chu-dau.md`) |
| AC8 | 375, 768, 1280, 1920 px: không tràn ngang trong lúc rồng bay |
| AC9 | Bản quay desktop và 375 px gửi chủ dự án, không đưa vào git |
| AC-Reg | 157/157 kiểm thử qua, kiểm tra kiểu qua, build qua. Không sửa server hay prompt |

Máy không có GPU, hoặc mạng chậm tới mức rồng không nạp kịp: logo hiện rồi mờ dần (3,2 s), vào trò chuyện dùng chuyển cảnh cũ.
