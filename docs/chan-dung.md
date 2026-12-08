# Chân dung bốn nhân vật (Phase 9)

Chân dung là tranh minh họa, không phải chân dung thật. Không ai biết chắc mặt thật của bốn người này; ảnh chỉ để người dùng
dễ nhận ra mình đang trò chuyện với ai. Câu này có ở trang "Về dữ liệu trò chuyện" và trong chữ thay thế (alt) của mọi ảnh.

## Nguồn tạo ảnh và cách làm

- Phong cách: tranh sơn mài phẳng và lì, mặt vàng quỳ, nét viền vàng mảnh, nền đen nâu trống. Chủ dự án chọn trong 3 hướng
  (`docs/phase9/de-xuat/chan-dung-3-huong.jpg`) và duyệt cả 4 ảnh ngày 08/12/2026.
- Mô hình: FLUX.2 [klein] 4B của Black Forest Labs (bản nén Q4_K_M), bộ đọc chữ Qwen3-4B, VAE chính thức, chạy bằng
  stable-diffusion.cpp ngay trên máy của chủ dự án. Không dùng Cloudflare, Gemini hay dịch vụ vẽ nào trên mạng.
- Thông số: 512 x 640, 4 bước, cfg 1.
- Không đưa ảnh tượng, tranh, hay người thật vào làm mẫu. Ảnh mẫu duy nhất là bản vẽ trước của chính mình, khi sửa mặt Ngô Quyền.
- Cân màu: `docs/phase9/chan-dung/goc/can-mau.py` đưa màu da về cùng tông, đổi nền sang màu then của web (`#15100c`), xóa đốm.
- Bản dùng trên web: `public/chan-dung/*.webp`, 400 x 500, 10–23 KB mỗi ảnh. Web không gọi AI để vẽ chân dung.

| Ảnh | Prompt (`docs/phase9/chan-dung/prompt/`) | Seed | Bản gốc (`docs/phase9/chan-dung/goc/`) |
|---|---|---|---|
| Ngô Quyền | `ngo-quyen-1-ve.txt`, rồi `ngo-quyen-2-sua-mat.txt` | 5, 5 | `D_ngo.png` |
| Trần Hưng Đạo | `tran-hung-dao.txt` | 5 | `C_tran.png` |
| Nguyễn Trãi | `nguyen-trai.txt` | 3 | `B_nguyen.png` |
| Quang Trung | `quang-trung.txt` | 11 | `F_quang11.png` |

## Điều khoản sử dụng

FLUX.2 [klein] 4B và Qwen3-4B phát hành theo giấy phép Apache 2.0, stable-diffusion.cpp theo giấy phép MIT. Các giấy phép này
cho dùng vào việc thương mại và không đòi quyền với ảnh vẽ ra. App vẫn ghi rõ đây là tranh minh họa.

## Điểm kiểm sử từng ảnh

Người làm tự soát bằng mắt, dựa trên hiểu biết chung về trang phục Việt, chưa đối chiếu với sách chuyên khảo hay nhà nghiên cứu.

| Ảnh | Trang phục | Chỗ phỏng dựng | Đã tránh |
|---|---|---|---|
| **Ngô Quyền**, thế kỷ X | Tóc búi, khăn vải nâu bịt trán, áo vải nâu cổ chéo, giáp vảy da che ngực | Giáp và khăn: tư liệu hình ảnh thế kỷ X còn lại rất ít | Giáp buộc dây kiểu Nhật, mũ trụ kiểu Tống, long bào |
| **Trần Hưng Đạo**, thế kỷ XIII | Tóc búi, khăn chàm, áo giao lĩnh sẫm màu, giáp vảy đỏ nâu cổ tròn. Vẽ lúc đã cao tuổi, khớp lời chào trong app | Kiểu giáp và màu giáp | Dáng tượng đài quen thuộc (mũ trụ, tay chỉ), tua dây kiểu Nhật |
| **Nguyễn Trãi**, thế kỷ XV | Khăn vải nâu bọc búi tóc, áo giao lĩnh vải nâu, vạt trái đè vạt phải. Vẽ lúc ở ẩn Côn Sơn, khớp lời chào trong app | Màu áo, kiểu quấn khăn | Phẩm phục và mũ cánh chuồn trong tranh thờ quen thuộc |
| **Quang Trung**, thế kỷ XVIII | Tóc búi, khăn đỏ bịt trán, áo đỏ cổ đứng thấp, giáp vảy đen. Vẽ lúc cầm quân | Kiểu giáp. Khăn và áo đỏ lấy theo lời tả quân Tây Sơn | Bím tóc và mũ áo nhà Thanh, long bào, khăn xếp |

Cả 4 ảnh: không có chữ hay triện, không lộ bàn tay, không thấy lỗi giải phẫu, không giống tượng, tranh hay diễn viên cụ thể nào.
