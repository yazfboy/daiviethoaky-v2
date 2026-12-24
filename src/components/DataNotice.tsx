/**
 * Thông báo dữ liệu (Phase 12): dùng ở bước tạo tài khoản (/dang-nhap), ở link "Về dữ liệu trò chuyện" và
 * trong trang Giới thiệu. Nói rõ có gì được lưu, lưu ở đâu, gửi đi đâu, xóa thế nào.
 */
export function DataNotice({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-ink-soft ${className}`}>
      <p>
        Các nhân vật ở đây do AI nhập vai theo sử liệu. Lời họ nói có thể sai, gặp chi tiết quan trọng bạn nên tra lại sách sử.
      </p>
      <p>
        <strong className="font-semibold text-ink">Lịch sử trò chuyện.</strong> Chỉ nằm trong trình duyệt của máy bạn dùng, máy chủ không lưu. Ở máy khác không
        xem được. Đăng xuất thì lịch sử vẫn nằm lại máy này, đăng nhập đúng tài khoản mới hiện ra; ai dùng chung máy và rành kỹ thuật
        vẫn có thể mở được, nên đừng trò chuyện trên máy lạ. Bạn xóa dữ liệu duyệt web, hoặc lâu ngày không vào (nhất là trên iPhone),
        thì trình duyệt có thể xóa mất lịch sử.
      </p>
      <p>
        <strong className="font-semibold text-ink">Tài khoản.</strong> Tên và mật khẩu cũng chỉ nằm trong trình duyệt này, mật khẩu ở dạng đã băm nên
        không ai đọc ngược lại được, kể cả bạn khi quên. Đừng dùng lại mật khẩu của email hay ngân hàng. Máy chủ chỉ nhận một mã ngẫu nhiên
        để biết bạn đã đăng nhập, và dùng địa chỉ mạng (IP) để chặn gọi dồn, không lưu lại.
      </p>
      <p>
        <strong className="font-semibold text-ink">Gửi cho AI.</strong> Những gì bạn gõ đi qua máy chủ của app (Render, đặt ở Mỹ) rồi tới Gemini, dịch vụ AI miễn phí của Google
        (Mỹ). Ở gói miễn phí, Google có thể dùng nội dung này để cải tiến sản phẩm của họ, nên bạn{" "}
        <strong className="font-semibold text-ink">đừng gõ họ tên, số điện thoại, địa chỉ hay chuyện riêng tư</strong>. Khi bật giọng đọc,
        lời đáp được gửi tới Google Gemini TTS để đọc thành tiếng; giọng đọc do AI tạo.
      </p>
      <p>
        <strong className="font-semibold text-ink">Góp ý.</strong> Gửi từ ứng dụng mail của bạn, nên người nhận thấy địa chỉ mail của bạn.
      </p>
      <p>
        <strong className="font-semibold text-ink">Xóa thế nào.</strong> Xóa từng cuộc ở trang Lịch sử, hoặc chọn “Xóa tài khoản” trong menu tài khoản để xóa hết
        khỏi máy này.
      </p>
      <p>Chân dung nhân vật là tranh minh họa, không phải chân dung thật.</p>
      <p className="text-ink">Trang dành cho người từ 18 tuổi trở lên.</p>
    </div>
  );
}
