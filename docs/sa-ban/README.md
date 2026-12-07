# Sa bàn trận đánh

Phase 8 thay minh họa video bằng sa bàn: bản đồ tự vẽ, ký hiệu các đạo quân và mũi tên hướng đánh, chia theo từng giai đoạn. File này ghi cách làm chủ dự án đã duyệt ngày 06/12/2026; các chỗ sửa khi làm sa bàn mẫu được duyệt ngày 07/12/2026. Mỗi trận có một file riêng trong thư mục này.

Thêm khi làm ba trận sau, duyệt cùng ba trận ngày 07/12/2026: ghi tên thành, đồn, bãi cọc lên bản đồ; ký hiệu đầm lầy và cầu phao; chữ hiện theo cỡ khung nhìn; kiểu phóng xa.

## Nền bản đồ

| Lớp | Nguồn | Giấy phép |
|---|---|---|
| Bờ biển, sông, hồ, đầm, đảo | OpenStreetMap, lấy qua Overpass API theo khung từng trận | ODbL 1.0, ghi "© OpenStreetMap contributors" |
| Núi, đồi | SRTM 1″ của NASA/USGS, lấy từ AWS Terrain Tiles (định dạng skadi) | công vực |

- Không dùng bản đồ nền dạng ô (tile), ảnh vệ tinh, bản đồ chụp từ sách hay trang web, ranh giới hành chính.
- `scripts/sa-ban/dung-nen.mjs` chạy một lần khi soạn trận, không chạy lúc build hay lúc người dùng xem. Các bước: lấy dữ liệu, chiếu phẳng quanh tâm trận, giản lược nét (Douglas–Peucker), dựng dải đồng mức từ SRTM, rung nét như vẽ tay với seed cố định, ghi ra `src/lib/saBan/nen/<nền>.json`. Có ba nền: `bach-dang` (trận 938 và 1288), `chi-lang` (trận 1427), `bac-ha` (trận 1789). Chạy lại với cùng dữ liệu cho ra cùng file. Tham số của từng nền (khung, vùng vẽ kỹ, sông và hồ được lấy) ghi kèm giải thích ở đầu script.
- Gói chỉ dùng khi soạn (devDependencies): `d3-contour` (ISC). Ghép đường bờ từ dữ liệu OSM viết tay trong script, không cần thêm gói. Trên web chỉ có SVG và Motion, không có thư viện bản đồ.
- File nền suy ra từ OSM là cơ sở dữ liệu phái sinh, phát hành theo ODbL 1.0. Chú giải của mọi sa bàn ghi nguồn dữ liệu nền.

## Địa lý thời ấy

Bờ biển và lòng sông đã đổi nhiều qua nghìn năm, nên sa bàn có hai lớp:

- **Ngày nay:** vẽ từ dữ liệu trên, nét mảnh và nhạt, để người xem định hướng.
- **Thời ấy:** vẽ tay theo tài liệu đã công bố (khảo cổ, địa mạo, sử liệu). Chỗ không chắc vẽ nét đứt và ghi "gần đúng". Mỗi chỗ chỉnh đều ghi nguồn trong file của trận.

Tên trên bản đồ dùng tên thời ấy (Đông Quan, Thăng Long, sông Nhị, ải Chi Lăng...), không ghi tên tỉnh, huyện hiện nay.

## Dữ liệu một trận

- `docs/sa-ban/<trận>.md` là bản để người duyệt: các giai đoạn, thời điểm, vị trí, hướng đánh, chỗ chắc chắn và chỗ ước đoán, nguồn sử liệu của từng giai đoạn.
- `src/lib/saBan/tran/<trận>.ts` chứa cùng nội dung dưới dạng dữ liệu có kiểu.
- Test đối chiếu hai bản: trùng danh sách giai đoạn, giai đoạn nào cũng có nguồn, mục gần đúng phải vẽ nét đứt, chữ đủ dấu.
- Tọa độ ghi `[kinh độ, vĩ độ]`. Mã trận và mã giai đoạn không đổi sau khi duyệt, vì lịch sử chat lưu sa bàn theo mã.
- Địa lý thời ấy (`oldGeo`): hình lấy sẵn trong file nền (`shapes`, vd. bờ đảo Hà Nam ngày nay) hoặc vòng tọa độ tự ghi; `labelAt` là chỗ đặt chữ.
- Mũi tên ghi `units` thì các đạo quân đó đi theo mũi tên: người đầu đi cùng đầu mũi tên và dừng ở cuối đường, người sau theo sau và dừng ở vị trí của mình. Điểm cuối đường phải trùng vị trí người đầu.
- Dấu (`marks`): bãi cọc, thành lũy, đồn, cầu phao. Dấu có `label` thì ghi tên lên bản đồ. `state: "chim"` (bãi cọc lúc triều lên) vẽ nhạt; `state: "gay"` là cầu đứt, hở khúc giữa.
- Trận vừa có khung nhìn cả vùng vừa có cận cảnh thì ghi `minKm`, `maxKm` cho từng chữ: chữ chỉ hiện khi khung nhìn cao trong khoảng ấy.
- Test còn kiểm vị trí trên nền: thủy quân và mũi tên của thủy quân phải nằm trên mặt nước (kể cả bãi triều, mặt nước thời ấy; khung nhìn cả vùng vẽ sông nét mảnh nên cho lệch chừng 4 px); bộ binh, kỵ binh, tượng binh không đứng giữa sông, biển. Chủ tướng đứng đâu cũng được.

## Ký hiệu

| Ký hiệu | Nghĩa |
|---|---|
| Màu son `#9b2c1f` | quân Đại Việt |
| Màu chàm `#2c3e5c` | quân đối phương |
| Nền giấy, viền chàm | bên thứ ba (vd. quân Lê Chiêu Thống) |
| Thuyền | thủy quân |
| Cờ chữ nhật | bộ binh |
| Cờ đuôi nheo | kỵ binh |
| Voi | tượng binh |
| Ấn vuông kèm tên | chủ tướng |
| Màu nhạt | quân đang mai phục; đậm lên khi xuất kích |
| Gạch chéo | đạo quân tan vỡ |
| Mũi tên nét liền | tiến công |
| Mũi tên rỗng (viền đậm, lòng tô rất nhạt) | rút lui |
| Nét đứt | vị trí hoặc hướng đi gần đúng |
| Bãi cọc vẽ nhạt | cọc chìm dưới nước triều |
| Mặt cầu kèm các thuyền đỡ, hở giữa | cầu phao đứt |
| Nền màu nước, mép nét đứt | bãi triều, mặt nước, đầm lầy thời ấy |

Ngoài ra có ký hiệu thành lũy, bãi cọc, đồn. Không dùng emoji hay chữ Hán làm ký hiệu. Mặt nước nền `#c9d3cc`, mép nét đứt `#5e7a70`. Độ tương phản: son trên giấy 6,22:1, chàm trên giấy 8,84:1, son trên nước 4,92:1, chàm trên nước 7,0:1. Chữ trên bản đồ có viền màu giấy.

Chú giải chỉ liệt kê ký hiệu có trong trận đang xem, luôn kèm dòng "Sơ đồ gần đúng", nghĩa của nét đứt và nguồn dữ liệu nền.

## Đặt chữ

`src/lib/saBan/layout.ts` xếp chữ cho từng cỡ khung; `tests/saBanLayout.test.ts` quét mọi giai đoạn ở 10 cỡ khung, từ điện thoại 360 px tới xem lớn.

- Tên quân luôn hiện, không tràn khung, không chui dưới nút hay chữ cố định ở góc, không đè tên và ký hiệu của quân khác.
- Tên thành, đồn, bãi cọc và tên sông, đất là chữ phụ: không đủ chỗ thì ẩn ở giai đoạn đó.
- Điện thoại có nút thu gọn ở góc trên phải, nên dấu Bắc nằm ở góc dưới phải.
- Khung dọc hẹp nhìn quá mép nền thì phần ngoài là lề giấy sẫm có kẻ viền.

## Chuyển động

- Sang giai đoạn kế: khung nhìn lia và phóng tới vùng `camera` của giai đoạn, mũi tên giai đoạn trước mờ đi, mũi tên mới vẽ dần từ đuôi tới mũi theo thứ tự trong dữ liệu (mũi dài vẽ lâu hơn để tốc độ đều). Đạo quân có mũi tên đi theo đầu mũi tên của mình; đạo quân không có mũi tên trượt thẳng sang vị trí mới.
- Hai khung nhìn chênh nhau quá 3 lần (vd. từ cả Bắc Hà vào Hà Hồi): phóng đều tay quanh một điểm đứng yên trên màn hình, lâu hơn một chút để mắt theo kịp.
- Lùi lại hay nhảy cóc nhiều giai đoạn: quân trượt thẳng về chỗ, mũi tên của giai đoạn đó vẽ lại.
- Quân ra khỏi khung nhìn thì mờ dần ở mép, không bị cắt nửa ký hiệu.
- Xem lớn: khung nhìn nới rộng thêm một phần tám mỗi phía, ký hiệu và chữ to hơn. Khung hẹp (điện thoại) dùng cỡ của khung minh họa.
- Bật giảm chuyển động thì hiện thẳng trạng thái cuối, không có hoạt ảnh.

## AI Đạo diễn

- Không thêm lượt gọi AI. Lượt gọi đạo diễn sẵn có trả thêm trường `saBan`: một mã `"<trận>/<giai đoạn>"` hoặc `"none"`.
- Danh sách mã gửi cho mô hình chỉ gồm trận có năm không quá năm "hiện tại" của nhân vật. Server kiểm lại lần nữa.

  | Nhân vật | Năm hiện tại | Trận được xem |
  |---|---|---|
  | Ngô Quyền | 939 | Bạch Đằng 938 |
  | Trần Hưng Đạo | 1300 | thêm Bạch Đằng 1288 |
  | Nguyễn Trãi | 1439 | thêm Chi Lăng – Xương Giang 1427 |
  | Quang Trung | 1791 | cả 4 trận |

- Chọn sa bàn khi lượt đó kể diễn biến trận, cách bày quân, hướng đánh, địa thế. Hỏi chung về cả trận thì mở giai đoạn đầu. Hỏi về hiện vật, di tích, tượng thì ra ảnh, không ra sa bàn.
- Có sa bàn thì không tìm ảnh, không vẽ tranh. Thứ tự lùi: sa bàn, ảnh tư liệu, tranh AI, không minh họa. Tải sa bàn lỗi thì hiện ảnh của chủ đề trận đó.
- Gửi câu mới không hủy lượt đạo diễn của câu trước. Kết quả tới muộn gắn vào lượt cũ (dấu "Có tư liệu"), không chiếm khung minh họa.
- Lịch sử chat lưu `{ kind: "sa-ban", battle, stage }`.

## Video đã gỡ

Code video của Phase 4 cất ở nhánh `video-luu`. Lượt cũ có video chỉ hiện thẻ link "Mở trên YouTube từ mm:ss", không nhúng khung phát, không tải ảnh thu nhỏ.
