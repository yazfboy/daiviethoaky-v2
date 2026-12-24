/**
 * Thông báo dữ liệu (Phase 12): dùng ở bước đồng ý lần đầu đăng nhập (/dang-ky), ở link "Về dữ liệu trò chuyện" và
 * trong trang Giới thiệu. Nói rõ lưu gì, để làm gì, lưu ở đâu, xóa thế nào (Luật Bảo vệ dữ liệu cá nhân 2025).
 */
export function DataNotice({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-ink-soft ${className}`}>
      <p>
        Các nhân vật ở đây do AI nhập vai theo sử liệu. Lời họ nói có thể sai, gặp chi tiết quan trọng bạn nên tra lại sách sử.
      </p>
      <p>
        <strong className="font-semibold text-ink">App lưu gì.</strong> Tên, email và ảnh đại diện của tài khoản Google bạn dùng để đăng
        nhập (không có mật khẩu); các cuộc trò chuyện của bạn (câu hỏi, lời đáp, minh họa kèm theo); góp ý bạn gửi; thời điểm bạn đồng ý
        thông báo này.
      </p>
      <p>
        <strong className="font-semibold text-ink">Để làm gì.</strong> Để bạn đăng nhập, nhận mail xác nhận, xem lại và trò chuyện tiếp ở
        máy khác; góp ý giúp nhóm sửa lỗi nội dung. Không quảng cáo, không bán hay chia sẻ cho ai khác.
      </p>
      <p>
        <strong className="font-semibold text-ink">Lưu ở đâu.</strong> Cơ sở dữ liệu Neon và máy chủ Render, cả hai đặt ở Oregon, Mỹ. Mail
        xác nhận và góp ý đi qua hộp thư Gmail của nhóm. Trình duyệt giữ một bản nhớ tạm của lịch sử, đăng xuất thì xóa.
      </p>
      <p>
        <strong className="font-semibold text-ink">Gửi cho AI.</strong> Những gì bạn gõ được gửi tới Gemini, dịch vụ AI miễn phí của Google
        (Mỹ). Ở gói miễn phí, Google có thể dùng nội dung này để cải tiến sản phẩm của họ, nên bạn{" "}
        <strong className="font-semibold text-ink">đừng gõ họ tên, số điện thoại, địa chỉ hay chuyện riêng tư</strong>. Khi bật giọng đọc,
        lời đáp được gửi tới Google Gemini TTS để đọc thành tiếng; giọng đọc do AI tạo.
      </p>
      <p>
        <strong className="font-semibold text-ink">Xóa thế nào.</strong> Xóa từng cuộc ở trang Lịch sử: nội dung mất ngay, máy chủ chỉ còn mã của cuộc. Xóa hẳn tài khoản trong menu ảnh đại
        diện: máy chủ xóa ngay mọi dữ liệu kể trên. Muốn nhóm xóa cả mail góp ý đã nhận, bạn gửi một góp ý nói rõ điều đó.
      </p>
      <p>Chân dung nhân vật là tranh minh họa, không phải chân dung thật.</p>
      <p className="text-ink">Trang dành cho người từ 18 tuổi trở lên.</p>
    </div>
  );
}
