# Âm thanh — Đại Việt Họa Ký (Phase 10)

Tài liệu ghi nhận đầy đủ nguồn và giấy phép các tệp tiếng hiệu ứng, dịch vụ giọng đọc AI, lời chào thu sẵn và cơ chế vận hành âm thanh của ứng dụng.

## 1. Tiếng hiệu ứng (rồng gầm & tiếng lửa)

Cả hai tệp tiếng hiệu ứng đều phát hành theo giấy phép **CC0 1.0 Universal (Public Domain)** — cho phép sử dụng miễn phí trên web công khai mà không bắt buộc ghi công; dự án vẫn ghi đầy đủ nguồn bên dưới. Không sử dụng âm thanh cắt từ phim hoặc trò chơi thương mại.

| Tệp trong dự án | Tên gốc & tác giả | Link nguồn | Giấy phép | Độ dài | Dung lượng | Mốc sử dụng |
|---|---|---|---|---|---|---|
| `public/am-thanh/rong-gam.mp3` | `DRAGON_ROAR.wav` — JoelAudio | https://freesound.org/people/JoelAudio/sounds/85568/ | **CC0 1.0** | 2,47 s | ~50,8 KB | Intro: mốc `0,95 s` (rồng rời logo). Chuyển cảnh vào chat: mốc `0,0 s` (tốc độ `1,15x`, nhỏ dần khi màn chat mở) |
| `public/am-thanh/lua-chay.mp3` | `fire-whoosh.wav` — hnhnh | https://freesound.org/people/hnhnh/sounds/244926/ | **CC0 1.0** | 3,86 s | ~89,3 KB | Intro: mốc `2,50 s` (sự kiện `"burn"`, fade-out `4,00–4,56 s`). Chuyển cảnh vào chat: mốc `0,0 s`, fade-out `0,32 s` khi màn chat lộ ra, dừng hẳn trước `"end"` |

- **Không tải trước ở trang chủ:** các tệp trong `public/am-thanh/` chỉ được tải khi người dùng bấm nút loa trên intro, bấm vào thẻ nhân vật để vào màn chat, hoặc đã bật tiếng từ trước và trình duyệt cho phép tự phát.
- **Giảm chuyển động (`prefers-reduced-motion: reduce`):** khi không chạy rồng lửa, ứng dụng không nạp và không phát tiếng rồng/lửa; giọng đọc nhân vật vẫn dùng bình thường.
- **Chính sách tự phát của trình duyệt:** lần mở đầu chưa có thao tác chạm/bấm thì intro chạy im lặng không sinh lỗi Console và có nút loa nhỏ để người dùng chủ động bật tiếng mà không nhảy qua intro.

## 2. Dịch vụ giọng đọc AI

- **Nhà cung cấp & model:** **Google Gemini TTS** gọi trực tiếp từ server qua SDK `@google/genai` (`v1beta`):
  - Model chính: `gemini-3.8-flash-lite-tts` (nhanh, streaming PCM 24 kHz mono, bắt đầu phát sau ~0,8–1,5 s).
  - Model dự phòng: `gemini-3.8-flash-tts` (tự chuyển khi model chính chạm hạn mức trên toàn bộ pool khóa).
- **Giọng đọc:** Một giọng nam trầm Bắc Bộ tạo bởi AI (`Charon`, không nhái giọng người thật cụ thể), chỉnh nhẹ tốc độ phát theo từng nhân vật qua Web Audio API:
  - Ngô Quyền: `1,00x`
  - Trần Hưng Đạo: `0,96x`
  - Nguyễn Trãi: `0,98x`
  - Quang Trung: `1,03x`
- **Điều khoản sử dụng trên web công khai:** Sử dụng theo **Gemini API Terms of Service** (Google AI Studio), cho phép dùng trên web công khai. Ở gói miễn phí, Google có thể sử dụng dữ liệu đầu vào/đầu ra để cải tiến sản phẩm; ứng dụng đã thông báo rõ điều này cùng việc giọng đọc do AI tạo trên tờ thiếp **"Về dữ liệu trò chuyện"**.
- **Bảo mật khóa:** Khóa API chỉ nằm phía server (`GEMINI_API_KEYS`, hoặc tách riêng bằng `TTS_GEMINI_API_KEYS`), có trạng thái cooldown riêng tách khỏi luồng chat, không bao giờ gửi xuống trình duyệt hoặc ghi vào log.
- **Giới hạn tần suất & dự phòng khi lỗi:**
  - `/api/tts` bắt buộc xác nhận 18+ (`dvhk_18`), giới hạn mặc định `12 lượt/phút, 90 lượt/giờ` mỗi phiên và `60 lượt/phút, 450 lượt/giờ` mỗi IP (`RATE_LIMIT_TTS`), tối đa 500 ký tự/đoạn.
  - Khi dịch vụ lỗi, sai khóa, hết hạn mức hoặc vượt giới hạn tần suất: lời đáp chữ vẫn chạy đủ bình thường, không chèn lỗi vào khung chat, chỉ hiện dấu nhỏ **"Giọng đọc tạm nghỉ"**.
- **Chuẩn hóa chữ trước khi đọc (`src/lib/ttsNormalize.ts`):** bỏ ký hiệu Markdown/emoji/URL, chuyển năm (vd `938`, `1288`, `1427`, `1789`), khoảng năm, số La Mã thế kỷ, ngày tháng và số lượng sang chữ tiếng Việt trước khi gửi TTS để tránh đọc sai năm.
- **Lưu đệm nghe lại:** mỗi lời đáp đã đọc xong được lưu đệm trong bộ nhớ trình duyệt (tối đa 15 lượt gần nhất trong phiên); bấm **Nghe lại** phát từ bộ nhớ đệm, không gọi `/api/tts` lần nữa.

## 3. Lời chào mở đầu thu sẵn (tệp tĩnh)

Lời chào mở đầu của cả 4 nhân vật (`character.greeting` trong `src/lib/characters.ts`) được thu sẵn một lần bằng chính `gemini-3.8-flash-lite-tts` (giọng `Charon`), nén MP3 80 kbps mono và phục vụ tĩnh từ `public/am-thanh/chao/` (cache 7 ngày). Khi phát lời chào, trình duyệt không gọi `/api/tts`.

| Nhân vật | Tệp tĩnh | Thời lượng |
|---|---|---|
| Ngô Quyền | `public/am-thanh/chao/ngo-quyen.mp3` | ~24,9 s |
| Trần Hưng Đạo | `public/am-thanh/chao/tran-hung-dao.mp3` | ~26,6 s |
| Nguyễn Trãi | `public/am-thanh/chao/nguyen-trai.mp3` | ~28,5 s |
| Quang Trung | `public/am-thanh/chao/quang-trung.mp3` | ~21,5 s |
