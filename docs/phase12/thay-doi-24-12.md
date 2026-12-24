# Thay đổi của chủ dự án ngày 24/12/2026

Các quyết định này thay cho phần tương ứng trong `PLAN.md` và trong AC của Phase 12.

| Trước | Nay |
|---|---|
| Lịch sử lưu trên máy chủ theo tài khoản, máy khác xem và chat tiếp được | Lịch sử chỉ nằm trong trình duyệt của máy đã dùng. Vẫn nhiều cuộc mỗi nhân vật, tách theo tài khoản Google trên cùng một máy |
| Tài khoản, góp ý nằm trong cơ sở dữ liệu Neon | Không có cơ sở dữ liệu. Tên, email, ảnh nằm trong cookie phiên đã ký ở trình duyệt |
| Mail xác nhận khi tạo tài khoản | Bỏ |
| Xác nhận 18+ gắn với tài khoản | Nhớ theo tài khoản trên từng máy (cookie đã ký, 1 năm); sang máy khác thì hỏi lại |
| Góp ý, báo sai sử do app gửi về mail nhóm | Mở ứng dụng mail của người dùng, điền sẵn nội dung, người dùng tự bấm gửi |
| Hỏi có đưa lịch sử cũ lên tài khoản không | Không hỏi: mọi thứ vẫn ở trong trình duyệt. Lịch sử cũ thành cuộc của tài khoản đăng nhập đầu tiên trên máy |
| Xóa tài khoản | "Xóa dữ liệu trên máy này": xóa hết lịch sử của tài khoản đó trên máy, rồi đăng xuất |
| Nhóm thực hiện | Một người: Đào Trọng Sơn (tên và email). Không ghi trường, cuộc thi |

AC bị ảnh hưởng:

- **AC2:** đăng xuất thì máy không hiện lịch sử nữa, nhưng dữ liệu còn trong trình duyệt và hiện lại khi đăng nhập đúng tài khoản. Không còn API lịch sử.
- **AC3:** không còn mail xác nhận; "máy khác không hỏi 18+ lại" không còn đúng.
- **AC4:** bỏ phần xem ở máy khác. Phần chữ đầu không chậm vẫn giữ.
- **AC5:** bỏ câu hỏi đưa lịch sử cũ lên. Phần nhiều cuộc, trang Lịch sử, xóa từng cuộc vẫn giữ.
- **AC6:** không còn dữ liệu người dùng trên máy chủ để kiểm chéo hay xóa. Cookie, khóa bí mật, log vẫn giữ. Góp ý không đi qua máy chủ nên không còn giới hạn tần suất.
- **AC7:** góp ý đi qua ứng dụng mail. Cài đặt giữ nguyên.
- **AC8:** bỏ phần cơ sở dữ liệu trục trặc. Phần Lighthouse vẫn giữ.
