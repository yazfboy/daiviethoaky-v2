# Bản đồ 4.000 năm (trang chủ)

Trạng thái: **Đã duyệt ngày 19/12/2026** (chủ dự án, mốc 1 của Phase 11). Cùng lần duyệt: nền dùng Natural Earth và dữ liệu độ cao AWS Terrain Tiles; núi vẽ nét bút lông theo ảnh mẫu chủ dự án gửi (chỉ học cách vẽ, không đồ lại). Ngày 24/12/2026 chủ dự án đổi cách bày: bản đồ là chính nền của trang chủ, tông sơn then nét vàng, không còn tấm giấy có khung.

Phase 11 đặt lên cột trái trang chủ một bản đồ Việt Nam đi qua các thời kỳ, từ Văn Lang – Âu Lạc tới nhà Nguyễn trước năm 1858, khép lại bằng khung "Việt Nam ngày nay". File này ghi cách làm; dữ liệu từng thời kỳ ở `thoi-ky.md`.

## Nền bản đồ

Nền là hình nước Việt Nam ngày nay, cố định, không đổi theo thời kỳ. Không vẽ cương vực của từng thời.

| Lớp | Nguồn | Giấy phép |
|---|---|---|
| Đất liền Việt Nam, đường biên giới trên bộ | Natural Earth 1:10m, lớp quốc gia theo quan điểm Việt Nam (`admin_0_countries_vnm`, có từ bản 5.1) | công vực |
| Đất liền nước láng giềng (chỉ tô nhạt, không ghi tên, không kẻ biên giới riêng) | cùng lớp `admin_0_countries_vnm`, chỉ lấy hình; bỏ bãi Scarborough, đảo Đông Sa | công vực |
| Đảo ven bờ (Bạch Long Vĩ, Cồn Cỏ, Lý Sơn, Phú Quý, Côn Đảo, Phú Quốc, Thổ Chu…) | hình Việt Nam trong lớp `admin_0_countries_vnm` | công vực |
| Quần đảo Hoàng Sa, quần đảo Trường Sa | hình đảo của Việt Nam trong lớp `admin_0_countries_vnm` (7 hình ở Hoàng Sa, 12 hình ở Trường Sa) và lớp `minor_islands` trong khung hai quần đảo; vẽ thành chấm theo tọa độ | công vực |
| Sông (những dòng lớp nguồn có quanh Việt Nam: Hồng, Đà, Cả, Ba, Mê Kông, Srêpốk…; lớp 1:10m không có sông Mã, Lô, Thái Bình, Hương, Đồng Nai) | Natural Earth 1:10m, lớp `rivers_lake_centerlines` | công vực |
| Đặt nét núi (không vẽ dải độ cao) | AWS Terrain Tiles, định dạng terrarium, mức 6 (16 tấm, khoảng 1,4 MB, chỉ dùng khi soạn) | dữ liệu mở AWS Open Data |

- Chọn Natural Earth vì là công vực và có lớp quốc gia vẽ theo quan điểm Việt Nam. Không lấy ranh giới từ OpenStreetMap: OSM vẽ theo hiện trạng kiểm soát và không xếp Hoàng Sa vào Việt Nam (đúng như `PLAN.md` đã ghi).
- Từ dữ liệu nguồn chỉ giữ hình (tọa độ). Mọi tên, mã, thuộc tính đi kèm đều bỏ khi dựng nền, nên trong file nền trên web không có tên gọi nước ngoài nào. Test quét file nền và dữ liệu thời kỳ để chắc chắn.
- Khi tải lớp `admin_0_countries_vnm`, script kiểm lại: Hoàng Sa và Trường Sa phải nằm trong hình Việt Nam hoặc được vẽ riêng như lớp của Việt Nam; không có đường nào khác ngoài bờ biển Việt Nam quanh hai quần đảo. Nếu lớp quan điểm Việt Nam không có hoặc không đạt, script dừng và báo, không tự lấy lớp khác.
- Trên biển không vẽ đường ranh giới, vùng đặc quyền kinh tế hay bất kỳ đường nào. Không có đường chín đoạn.
- `scripts/ban-do/dung-nen.mjs` chạy một lần khi soạn, như `scripts/sa-ban/dung-nen.mjs`: lấy dữ liệu (đệm ở `.cache/ban-do/`), chiếu phẳng quanh [106° Đ, 16° B], giản lược nét (Douglas–Peucker), tách bờ biển với biên giới trên bộ theo đỉnh chung giữa các nước, rải nét núi theo độ cao với seed cố định, ghi ra `src/lib/banDo/nen.json` (khoảng 76 KB sau gzip; cả gói bản đồ khoảng 95 KB). Chạy lại với cùng dữ liệu cho cùng file. Không chạy lúc build hay lúc người dùng xem.
- `scripts/ban-do/tu-tai-lieu.mjs` sinh `src/lib/banDo/thoiKy.ts` từ `thoi-ky.md`; test đọc tài liệu bằng bộ đọc riêng để bắt chỗ sửa tay một bên.
- Trên web chỉ có canvas và SVG tự vẽ; không thư viện bản đồ, không bản đồ dạng ô, không ảnh vệ tinh, không gọi dịch vụ ngoài.
- Chú giải ghi: "Nền là lãnh thổ Việt Nam ngày nay, không phải cương vực thời ấy. Vòng nét đứt: vị trí gần đúng. Dữ liệu nền: Natural Earth (công vực); độ cao: AWS Terrain Tiles."

## Cách vẽ: bản đồ là nền trang

- Không có khung hay tấm giấy. Lớp cảnh phủ kín nền trang (từ 24/12/2026: tới tận chân trang), nằm dưới các thẻ nhân vật; tên thời kỳ, điểm, nút nổi thẳng trên nền. Sau mỗi khối chữ, nền dịu xuống theo hình bầu dục mềm để đọc rõ. Mặt trống đồng thấp thoáng ở chỗ biển. Logo chỉ có ở thanh trên cùng.
- Vùng xa (78°–158° Đ, 14° N–45° B, ngoài vùng vẽ kỹ): chỉ hình đất, nét bờ và núi, giản lược mạnh, để khung cả nước phủ kín màn rộng. Không tên, không biên giới; bỏ bãi Scarborough và đảo Đông Sa.
- Màu lấy từ bảng màu sơn mài của trang: biển là chính nền sơn then, ven bờ ánh gỉ đồng; đất nâu sơn mài; bờ biển Việt Nam và sống núi nét vàng quỳ; đất nước bạn chìm hẳn xuống; biên giới trên bộ của Việt Nam nét đứt; không kẻ biên giới giữa các nước bạn.
- Núi: mỗi ngọn là nét bút lông có mặt khuất bên phải, vài nét rìu bổ, chân núi tan vào đất; ngọn gần che ngọn xa. Hai mức: "xa" (ngọn to, thưa) cho khung cả nước, "gần" cho khung vùng.
- `src/components/banDo/lopNen.ts` vẽ bằng canvas, mỗi khung nhìn một lần. Lúc lia chỉ dời tấm đã vẽ bằng CSS transform; tới nơi thì tấm nét hiện dần lên trên. (Bản SVG thử trước đó bị vẽ lại liên tục, chỉ được 11–35 hình/giây ở 1920×1080; bản canvas được 50–61, đo trên Intel UHD 630.)

## Chữ cố định trên nền

| Chữ | Ở đâu |
|---|---|
| Quần đảo Hoàng Sa | cạnh quần đảo, khung chính |
| Quần đảo Trường Sa | cạnh quần đảo, khung chính |
| Biển Đông | giữa vùng biển phía đông |

Không ghi tên nước láng giềng, tên vịnh hay tên vùng biển nào khác. Không ghi tên tỉnh trên nền.

## Khung nhìn

- **Toàn quốc:** đất liền từ Hà Giang tới Cà Mau, quần đảo Hoàng Sa và quần đảo Trường Sa đều nằm trong khung chính, đúng vị trí thật. Khung nào (kể cả lúc đang lia) thấy trọn đất nước thì luôn có tên hai quần đảo và chữ "Biển Đông". Khung vùng thấy quần đảo nào trên nền trang thì ghi tên quần đảo ấy; quần đảo khuất hẳn sau thẻ nhân vật thì không ghi tên.
- **Vùng:** thời kỳ có điểm dồn ở miền Bắc thì khung nhìn phóng vào vùng ấy (ghi trong từng thời kỳ). Khung vùng không hiện trọn hình đất nước nên không bắt buộc có hai quần đảo; góc dưới trái có ô định vị nhỏ (hình cả nước kèm hai quần đảo, ô chữ nhật đánh dấu vùng đang xem).
- **Màn hẹp hơn 1280 px** (điện thoại, máy tính bảng): bản đồ nằm dưới bốn thẻ nhân vật, chữ giới thiệu giữ nguyên, nên thẻ nhân vật đầu tiên vẫn lọt màn hình đầu; gói bản đồ chỉ nạp khi bản đồ vào màn hình.
- **Khung đầu tiên** khi bản đồ hiện ra là khung toàn quốc (có đủ hai quần đảo, Biển Đông), giữ một nhịp rồi mới lia vào thời kỳ đầu. Khung kết "Việt Nam ngày nay" cũng là khung toàn quốc.
- Sang thời kỳ mới: khung nhìn lia và phóng tới vùng của thời kỳ ấy; điểm cũ mờ đi, điểm mới hiện lên.

## Điểm trên bản đồ

Mỗi điểm có: mã (không đổi sau khi duyệt), loại, tên thời ấy, tên ngày nay, năm, tọa độ `[kinh độ, vĩ độ]`, mức chắc chắn của vị trí, nhân vật liên quan (nếu có), mô tả 1–2 câu, nguồn.

| Loại | Ký hiệu |
|---|---|
| Kinh đô | ô vuông lồng hai lớp, màu son trên nền ngà |
| Trận đánh | hai nét chéo, màu son trên nền ngà |
| Địa danh, sự kiện | chấm tròn, màu son trên nền ngà |
| Vị trí gần đúng | ký hiệu có vòng nét đứt bao ngoài |
| Điểm gắn với một trong 4 nhân vật | ký hiệu như trên, thêm viền đồng; thẻ ngắn có nút "Trò chuyện với <tên>" |

- **Gần đúng:** chỗ chính xác chưa xác định, hoặc sự kiện diễn ra trên một vùng rộng; chấm đặt ở chỗ được nhiều nguồn nhận là gần nhất. Chú giải ghi: "Vòng nét đứt: vị trí gần đúng."
- **Tên ngày nay** ghi theo đơn vị hành chính cấp tỉnh sau sắp xếp từ ngày 01/07/2025 (vd. Hội An nay thuộc thành phố Đà Nẵng, Tây Sơn nay thuộc tỉnh Gia Lai). Không ghi cấp xã để tránh sai khi tên xã còn đổi.
- **Theo truyền thuyết:** chuyện chỉ có trong truyền thuyết thì ghi rõ ba chữ này trong mô tả.
- **Lời về Chăm Pa, Chân Lạp, Phù Nam, Xiêm và các nước phương Bắc:** viết trung tính theo sử liệu. Dùng "quân Nam Hán", "quân Nguyên", "quân Minh", "quân Thanh", "quân Xiêm", "vua Chăm Pa", không dùng "giặc".
- **Khoảng cách:** trong một thời kỳ, các điểm cách nhau đủ xa để mỗi điểm có vùng bấm 44 px riêng ở điện thoại 360 px. Thời kỳ khung toàn quốc chỉ có một điểm ở đồng bằng sông Hồng. Chỗ nào vẫn quá gần (vd. Thăng Long và Như Nguyệt), bố cục đẩy nút bấm ra kèm một nét dẫn về vị trí thật; tên điểm là chữ phụ, thiếu chỗ thì ẩn, điểm vẫn bấm được.
- Không có sự kiện từ năm 1858 về sau.

## Thẻ nhân vật sáng theo thời kỳ

| Thời kỳ | Chứa năm | Thẻ sáng |
|---|---|---|
| Khúc – Ngô – Đinh – Tiền Lê | 938 | Ngô Quyền |
| Nhà Trần | 1288 | Trần Hưng Đạo |
| Nhà Hồ, Lam Sơn và Lê sơ | 1428 | Nguyễn Trãi |
| Tây Sơn | 1789 | Quang Trung |

Các thời kỳ khác không thẻ nào sáng. Chỉ thêm trạng thái sáng; nội dung thẻ giữ nguyên.

## Dữ liệu

- `docs/ban-do/thoi-ky.md` là bản để duyệt; `src/lib/banDo/thoiKy.ts` chứa cùng nội dung dưới dạng dữ liệu có kiểu.
- Test đối chiếu hai bản: trùng danh sách thời kỳ và điểm, trùng tên, năm, tọa độ, mức chắc chắn, nhân vật; điểm nào cũng có nguồn; chữ đủ dấu tiếng Việt; không có tên gọi nước ngoài nào của hai quần đảo và vùng biển (danh sách cấm theo AC2 nằm trong file test); không năm nào từ 1858 trở đi.
- Test bố cục quét mọi thời kỳ ở các cỡ 360×740, 390×844 và 1920×1080: điểm nằm trong khung, vùng bấm không chồng, tên điểm không tràn, không đè nhau.

## Nguồn sử liệu

Nguồn ghi theo tên sách và quyển (hoặc kỷ, hồi). Lời mô tả trong `thoi-ky.md` tự viết, không chép bản dịch hay sách giáo khoa nào. Lần soạn này viết từ hiểu biết về các bộ sử ấy, **chưa mở lại nguyên văn từng đoạn** như khi soạn sa bàn; các mục đánh dấu "cần đối chiếu" là chỗ số quyển hoặc chi tiết nên kiểm lại trước khi duyệt. Bốn điểm trận đánh 938, 1288, 1427, 1789 dùng lại nguồn đã duyệt trong `docs/sa-ban/`.

Viết tắt dùng trong `thoi-ky.md`:

| Viết tắt | Sách |
|---|---|
| Toàn thư | Đại Việt sử ký toàn thư (bản Chính Hòa 1697) |
| Cương mục | Khâm định Việt sử thông giám cương mục |
| Thực lục | Đại Nam thực lục (tiền biên, chính biên) |
| Liệt truyện | Đại Nam chính biên liệt truyện |
| HLNTC | Hoàng Lê nhất thống chí |
