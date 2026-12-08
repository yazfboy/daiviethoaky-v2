# Tách rồng từ logo (Phase 9)

Chỉ cần chạy lại khi đổi logo. Cần Python với numpy, opencv-python, scipy, scikit-image, pillow.

1. Tạo một thư mục tạm, chép bốn file `.py` này và ảnh logo gốc (đặt tên `logo.png`, 1254 x 1254) vào đó.
2. `python seg.py`: tách con rồng khỏi nền (GrabCut theo xương vẽ tay) ra `dragon_mask.png`.
3. `python build.py`: phục hồi mặt trống bị rồng che, tách lớp chữ và mây, cắt đầu và chân.
4. `python tile.py`: nắn thẳng thân thành dải vảy lặp liền, gom đuôi, đầu, chân vào một tấm; xuất `at2.json`
   (chép thành `src/components/motion/rong/xuong.json`).
5. `pack.py` nén sang WebP vào `public/`, `gateway/`, `src/app/`. Chạy file trong repo, đứng ở thư mục tạm.

Hình trong `public/` được trình duyệt giữ 7 ngày, đổi hình thì đổi luôn tên file.
