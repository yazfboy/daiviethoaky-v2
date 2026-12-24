# Thay đổi của chủ dự án ngày 24/12/2026

Các quyết định này thay cho phần tương ứng trong `PLAN.md` và trong AC của Phase 12. Đổi hai lần trong ngày: lần đầu bỏ cơ sở dữ liệu và mail, giữ đăng nhập Google; lần sau bỏ luôn Google.

| Trước | Nay |
|---|---|
| Đăng nhập bằng Google, không có mật khẩu | Tài khoản tên và mật khẩu, tạo ngay trong app. Nằm trong trình duyệt, mật khẩu băm PBKDF2; máy chủ chỉ nhận một mã ngẫu nhiên để cấp phiên |
| Đăng nhập máy khác vẫn thấy lịch sử | Tài khoản và lịch sử chỉ dùng được trên máy và trình duyệt đã tạo. Quên mật khẩu thì không lấy lại được |
| Tài khoản, lịch sử, góp ý nằm trong cơ sở dữ liệu Neon | Không có cơ sở dữ liệu |
| Mail xác nhận khi tạo tài khoản | Bỏ |
| Xác nhận 18+ gắn với tài khoản | Hỏi một lần khi tạo tài khoản, nhớ trong tài khoản |
| Góp ý, báo sai sử do app gửi về mail nhóm | Mở ứng dụng mail của người dùng, điền sẵn nội dung, người dùng tự bấm gửi |
| Hỏi có đưa lịch sử cũ lên tài khoản không | Không hỏi. Lịch sử cũ thành cuộc của tài khoản đăng nhập đầu tiên trên máy |
| Nhóm thực hiện | Một người: Đào Trọng Sơn (tên và email). Không ghi trường, cuộc thi |

AC bị ảnh hưởng:

- **AC1:** nút tài khoản hiện chữ cái đầu và tên, không có ảnh và email.
- **AC2:** bỏ mọi phần về Google. Khách bấm nhân vật thì sang trang tạo tài khoản, xong về đúng nơi định tới. Đăng xuất thì máy không hiện lịch sử, đăng nhập đúng tài khoản thì hiện lại. API AI không có phiên vẫn trả 401.
- **AC3:** không còn mail. Không tick đồng ý thì không tạo được tài khoản; đăng nhập lại không hỏi 18+ nữa.
- **AC4:** bỏ phần xem ở máy khác. Phần chữ đầu không chậm vẫn giữ.
- **AC5:** bỏ câu hỏi đưa lịch sử cũ lên. Phần nhiều cuộc, trang Lịch sử, xóa từng cuộc vẫn giữ.
- **AC6:** không còn dữ liệu người dùng trên máy chủ. Cookie, khóa bí mật, log, giới hạn số lần đăng nhập vẫn giữ. Xóa tài khoản là xóa tài khoản và lịch sử khỏi máy.
- **AC7:** góp ý đi qua ứng dụng mail. Cài đặt giữ nguyên.
- **AC8:** bỏ phần cơ sở dữ liệu trục trặc. Phần Lighthouse vẫn giữ.
