// Sinh tự động từ docs/ban-do/thoi-ky.md (đã duyệt) bởi scripts/ban-do/tu-tai-lieu.mjs. Không sửa tay.
import type { ThoiKy } from "./types";

export const THOI_KY: ThoiKy[] = [
  {
    "id": "van-lang-au-lac",
    "ten": "Văn Lang – Âu Lạc",
    "tenNgan": "Văn Lang",
    "khoang": "khoảng thế kỷ VII TCN – 179 TCN",
    "tomTat": "Theo truyền thuyết, các vua Hùng dựng nước Văn Lang ở vùng trung du và đồng bằng sông Hồng; khảo cổ cho thấy nơi đây có văn hóa Đông Sơn với trống đồng. An Dương Vương lập nước Âu Lạc, đóng đô ở Cổ Loa, tới khi Triệu Đà chiếm nước.",
    "khung": [
      104.5,
      19.2,
      107.3,
      22
    ],
    "diem": [
      {
        "id": "phong-chau",
        "loai": "kinh-do",
        "ten": "Phong Châu",
        "tenNay": "vùng Bạch Hạc, Việt Trì, tỉnh Phú Thọ",
        "nam": "thời Hùng Vương",
        "toaDo": [
          105.43,
          21.29
        ],
        "ganDung": true,
        "moTa": "Theo truyền thuyết, các vua Hùng đóng đô ở Phong Châu, đặt tên nước là Văn Lang. Chưa tìm thấy dấu tích kinh đô nên chấm đặt ở vùng Bạch Hạc, nơi truyền thuyết và sử cũ cùng nhắc tới.",
        "nguon": "Toàn thư, Ngoại kỷ q.1 (Hồng Bàng thị kỷ); Lĩnh Nam chích quái, truyện Hồng Bàng thị."
      },
      {
        "id": "dong-son",
        "loai": "dia-danh",
        "ten": "Làng Đông Sơn",
        "tenNay": "làng Đông Sơn bên sông Mã, tỉnh Thanh Hóa",
        "nam": "khoảng thế kỷ VII TCN – thế kỷ I",
        "toaDo": [
          105.8,
          19.84
        ],
        "ganDung": false,
        "moTa": "Nơi đầu tiên tìm thấy di vật của nền văn hóa mang tên Đông Sơn, nổi tiếng với trống đồng, vũ khí và đồ trang sức bằng đồng. Hoa văn trống đồng là nguồn cảm hứng cho nền trang chủ.",
        "nguon": "Hà Văn Tấn (chủ biên), Văn hóa Đông Sơn ở Việt Nam, NXB Khoa học xã hội, 1994."
      },
      {
        "id": "co-loa-au-lac",
        "loai": "kinh-do",
        "ten": "Cổ Loa",
        "tenNay": "Cổ Loa, thành phố Hà Nội",
        "nam": "257 TCN (theo Toàn thư)",
        "toaDo": [
          105.873,
          21.115
        ],
        "ganDung": false,
        "moTa": "An Dương Vương lập nước Âu Lạc, xây thành Cổ Loa nhiều vòng, nay còn dấu lũy đất. Chuyện thần Kim Quy cho móng làm nỏ thần là theo truyền thuyết.",
        "nguon": "Toàn thư, Ngoại kỷ q.1 (Thục kỷ); Lĩnh Nam chích quái, truyện Kim Quy."
      }
    ]
  },
  {
    "id": "bac-thuoc",
    "ten": "Bắc thuộc và các cuộc khởi nghĩa",
    "tenNgan": "Bắc thuộc",
    "khoang": "179 TCN – 905",
    "tomTat": "Hơn một nghìn năm đất Giao Chỉ, Cửu Chân thuộc các triều phương Bắc, xen những cuộc khởi nghĩa của Hai Bà Trưng, Bà Triệu, Lý Bí, Mai Thúc Loan, Phùng Hưng. Cùng thời, ở miền Trung có nước Lâm Ấp (về sau là Chăm Pa), ở miền Nam có nước Phù Nam.",
    "khung": "toan-quoc",
    "diem": [
      {
        "id": "me-linh",
        "loai": "kinh-do",
        "ten": "Mê Linh",
        "tenNay": "vùng Mê Linh, thành phố Hà Nội",
        "nam": "40 – 43",
        "toaDo": [
          105.73,
          21.18
        ],
        "ganDung": true,
        "moTa": "Năm 40, Trưng Trắc cùng em là Trưng Nhị dấy binh, lấy được 65 thành, xưng vương, đóng đô ở Mê Linh. Năm 43 quân Hán do Mã Viện cầm sang đánh, Hai Bà thua trận.",
        "nguon": "Hậu Hán thư q.24 (Mã Viện truyện) và q.86 (Nam Man truyện); Toàn thư, Ngoại kỷ q.3."
      },
      {
        "id": "nui-nua",
        "loai": "su-kien",
        "ten": "Núi Nưa",
        "tenNay": "núi Nưa, tỉnh Thanh Hóa",
        "nam": "248",
        "toaDo": [
          105.63,
          19.63
        ],
        "ganDung": true,
        "moTa": "Năm 248, Triệu Ẩu, dân gian gọi là Bà Triệu, tụ quân ở quận Cửu Chân đánh quân Ngô; Lục Dận đem quân sang dẹp. Núi Nưa là nơi tụ quân theo lời truyền ở địa phương.",
        "nguon": "Toàn thư, Ngoại kỷ q.4 (năm Mậu Thìn 248); Tam quốc chí, Ngô thư, Lục Dận truyện."
      },
      {
        "id": "tra-kieu",
        "loai": "kinh-do",
        "ten": "Trà Kiệu",
        "tenNay": "Trà Kiệu, thành phố Đà Nẵng",
        "nam": "khoảng 192",
        "toaDo": [
          108.236,
          15.826
        ],
        "ganDung": true,
        "moTa": "Cuối thời Đông Hán, khoảng năm 192, Khu Liên ở huyện Tượng Lâm tự lập làm vua, mở đầu nước Lâm Ấp, về sau gọi là Chăm Pa. Nhiều nhà nghiên cứu cho Trà Kiệu là kinh thành Simhapura của Chăm Pa trong nhiều thế kỷ.",
        "nguon": "Tấn thư q.97 (Tứ di truyện, Lâm Ấp); Thủy kinh chú q.36."
      },
      {
        "id": "oc-eo",
        "loai": "dia-danh",
        "ten": "Óc Eo",
        "tenNay": "Óc Eo – Ba Thê, tỉnh An Giang",
        "nam": "khoảng thế kỷ I – VII",
        "toaDo": [
          105.15,
          10.25
        ],
        "ganDung": false,
        "moTa": "Thương cảng lớn của nước Phù Nam, nơi tìm thấy đồ vật từ Ấn Độ, Trung Hoa và vùng Địa Trung Hải. Sử Trung Hoa chép Phù Nam là nước lớn ở phương Nam, buôn bán đường biển.",
        "nguon": "Lương thư q.54 (Chư di truyện, Phù Nam); hồ sơ di tích quốc gia đặc biệt Óc Eo – Ba Thê."
      }
    ]
  },
  {
    "id": "ngo-dinh-le",
    "ten": "Khúc – Ngô – Đinh – Tiền Lê",
    "tenNgan": "Ngô – Đinh",
    "khoang": "905 – 1009",
    "tomTat": "Họ Khúc rồi Dương Đình Nghệ giành quyền tự chủ; năm 938 Ngô Quyền phá quân Nam Hán trên sông Bạch Đằng, mở thời độc lập. Đinh Bộ Lĩnh dẹp loạn, lập nước Đại Cồ Việt; Lê Hoàn đánh lui quân Tống năm 981.",
    "khung": [
      104.8,
      19.8,
      107.5,
      21.9
    ],
    "nhanVat": "ngo-quyen",
    "diem": [
      {
        "id": "duong-lam",
        "loai": "dia-danh",
        "ten": "Đường Lâm",
        "tenNay": "Đường Lâm, thành phố Hà Nội",
        "nam": "898",
        "toaDo": [
          105.475,
          21.155
        ],
        "ganDung": true,
        "nhanVat": "ngo-quyen",
        "moTa": "Toàn thư chép Ngô Quyền người Đường Lâm, nhà nhiều đời làm quan to. Phần đông nhà nghiên cứu cho là làng Đường Lâm ở Sơn Tây; cũng có ý kiến khác nên vị trí ghi gần đúng.",
        "nguon": "Toàn thư, Ngoại kỷ q.5 (Ngô kỷ); Cương mục, Tiền biên q.5."
      },
      {
        "id": "bach-dang-938",
        "loai": "tran",
        "ten": "Sông Bạch Đằng, 938",
        "tenNay": "cửa sông Bạch Đằng, giữa thành phố Hải Phòng và tỉnh Quảng Ninh",
        "nam": "938",
        "toaDo": [
          106.8,
          20.84
        ],
        "ganDung": true,
        "nhanVat": "ngo-quyen",
        "moTa": "Ngô Quyền cho cắm cọc đầu bịt sắt ở cửa biển, nhử thuyền Nam Hán vào lúc triều lên rồi đánh khi triều rút. Thuyền mắc cọc, Hoằng Tháo tử trận, vua Nam Hán thu quân về.",
        "nguon": "Tư trị thông giám q.281; Toàn thư, Ngoại kỷ q.5; Việt sử lược q.thượng; Tân Ngũ đại sử q.65."
      },
      {
        "id": "co-loa-ngo",
        "loai": "kinh-do",
        "ten": "Cổ Loa",
        "tenNay": "Cổ Loa, thành phố Hà Nội",
        "nam": "939",
        "toaDo": [
          105.873,
          21.115
        ],
        "ganDung": false,
        "nhanVat": "ngo-quyen",
        "moTa": "Mùa xuân năm 939, Ngô Quyền xưng vương, đặt trăm quan, đóng đô ở Cổ Loa, thành cũ của An Dương Vương.",
        "nguon": "Toàn thư, Ngoại kỷ q.5 (Ngô kỷ)."
      },
      {
        "id": "hoa-lu",
        "loai": "kinh-do",
        "ten": "Hoa Lư",
        "tenNay": "Hoa Lư, tỉnh Ninh Bình",
        "nam": "968",
        "toaDo": [
          105.905,
          20.285
        ],
        "ganDung": false,
        "moTa": "Năm 968, Đinh Bộ Lĩnh dẹp xong các sứ quân, lên ngôi hoàng đế, đặt tên nước là Đại Cồ Việt, đóng đô ở Hoa Lư. Nhà Tiền Lê của Lê Hoàn vẫn giữ kinh đô này.",
        "nguon": "Toàn thư, Bản kỷ q.1."
      }
    ]
  },
  {
    "id": "nha-ly",
    "ten": "Nhà Lý",
    "tenNgan": "Lý",
    "khoang": "1009 – 1225",
    "tomTat": "Lý Công Uẩn lên ngôi, dời đô ra Thăng Long; năm 1054 đổi tên nước là Đại Việt. Lý Thường Kiệt chặn quân Tống ở sông Như Nguyệt; phía nam, ranh giới với Chăm Pa dời xuống vùng Quảng Bình, Quảng Trị ngày nay.",
    "khung": [
      104.3,
      16.6,
      107.8,
      22.2
    ],
    "diem": [
      {
        "id": "thang-long-ly",
        "loai": "kinh-do",
        "ten": "Thăng Long",
        "tenNay": "Hoàng thành Thăng Long, thành phố Hà Nội",
        "nam": "1010",
        "toaDo": [
          105.84,
          21.035
        ],
        "ganDung": false,
        "moTa": "Mùa thu năm 1010, Lý Thái Tổ xuống chiếu dời đô từ Hoa Lư ra thành Đại La. Sử chép thuyền vua tới dưới thành thì có rồng vàng bay lên, nhân đó đổi tên là Thăng Long; chuyện rồng là theo truyền thuyết.",
        "nguon": "Toàn thư, Bản kỷ q.2 (năm Canh Tuất 1010, có chép Chiếu dời đô)."
      },
      {
        "id": "nhu-nguyet",
        "loai": "tran",
        "ten": "Sông Như Nguyệt",
        "tenNay": "sông Cầu, đoạn qua tỉnh Bắc Ninh",
        "nam": "1077",
        "toaDo": [
          105.98,
          21.22
        ],
        "ganDung": true,
        "moTa": "Đầu năm 1077, quân Tống do Quách Quỳ cầm kéo tới bờ bắc sông Như Nguyệt; Lý Thường Kiệt đắp lũy dọc bờ nam chặn lại, hai bên giằng co nhiều tuần rồi quân Tống rút về. Theo truyền thuyết, bài thơ \"Nam quốc sơn hà\" vang lên trong đền thờ bên sông.",
        "nguon": "Toàn thư, Bản kỷ q.3 (năm Bính Thìn 1076, Đinh Tỵ 1077); Tống sử q.488 (Giao Chỉ truyện)."
      },
      {
        "id": "ba-chau-1069",
        "loai": "su-kien",
        "ten": "Ba châu Bố Chính, Địa Lý, Ma Linh",
        "tenNay": "vùng phía bắc tỉnh Quảng Trị (gồm đất tỉnh Quảng Bình cũ)",
        "nam": "1069",
        "toaDo": [
          106.75,
          17.25
        ],
        "ganDung": true,
        "moTa": "Năm 1069, vua Lý Thánh Tông đem quân đánh Chăm Pa, bắt được vua Chăm Pa là Chế Củ. Chế Củ dâng ba châu Địa Lý, Ma Linh, Bố Chính để được tha về.",
        "nguon": "Toàn thư, Bản kỷ q.3 (năm Kỷ Dậu 1069); Cương mục, Chính biên q.3."
      }
    ]
  },
  {
    "id": "nha-tran",
    "ten": "Nhà Trần",
    "tenNgan": "Trần",
    "khoang": "1225 – 1400",
    "tomTat": "Nhà Trần ba lần đánh lui quân Mông – Nguyên vào các năm 1258, 1285 và 1288, lần cuối trên sông Bạch Đằng dưới quyền Hưng Đạo vương Trần Quốc Tuấn. Năm 1306, hai châu Ô, Lý của Chăm Pa thuộc về Đại Việt.",
    "khung": [
      104.6,
      16.3,
      107.8,
      21.8
    ],
    "nhanVat": "tran-hung-dao",
    "diem": [
      {
        "id": "dong-bo-dau",
        "loai": "tran",
        "ten": "Đông Bộ Đầu",
        "tenNay": "bờ sông Hồng, thành phố Hà Nội",
        "nam": "1258",
        "toaDo": [
          105.855,
          21.045
        ],
        "ganDung": true,
        "moTa": "Tháng Giêng năm 1258, vua Trần Thái Tông đem thuyền ngược sông đánh quân Mông Cổ ở Đông Bộ Đầu; quân Mông Cổ bỏ Thăng Long rút về.",
        "nguon": "Toàn thư, Bản kỷ q.5 (năm Mậu Ngọ 1258)."
      },
      {
        "id": "van-kiep",
        "loai": "dia-danh",
        "ten": "Vạn Kiếp",
        "tenNay": "Kiếp Bạc, thành phố Hải Phòng",
        "nam": "1285 – 1300",
        "toaDo": [
          106.4,
          21.11
        ],
        "ganDung": true,
        "nhanVat": "tran-hung-dao",
        "moTa": "Đất phong của Hưng Đạo vương, nơi ông tụ quân trong hai lần kháng chiến chống quân Nguyên. Ông mất ở đây năm 1300.",
        "nguon": "Toàn thư, Bản kỷ q.5 (năm 1285, 1287) và q.6 (năm Canh Tý 1300)."
      },
      {
        "id": "bach-dang-1288",
        "loai": "tran",
        "ten": "Sông Bạch Đằng, 1288",
        "tenNay": "sông Bạch Đằng, đoạn từ Tràng Kênh xuống cửa sông Chanh, giữa thành phố Hải Phòng và tỉnh Quảng Ninh",
        "nam": "1288",
        "toaDo": [
          106.75,
          20.92
        ],
        "ganDung": true,
        "nhanVat": "tran-hung-dao",
        "moTa": "Ngày 9/4/1288, quân Trần chặn đường rút của thủy quân Nguyên trên sông Bạch Đằng; thuyền Nguyên mắc bãi cọc khi triều rút, Ô Mã Nhi bị bắt. Khảo cổ đã tìm thấy ba bãi cọc ở khúc sông này.",
        "nguon": "Toàn thư, Bản kỷ q.5; Cương mục, Chính biên q.8; Nguyên sử q.209."
      },
      {
        "id": "chau-o-ly",
        "loai": "su-kien",
        "ten": "Châu Ô, châu Lý",
        "tenNay": "vùng phía nam tỉnh Quảng Trị và thành phố Huế",
        "nam": "1306",
        "toaDo": [
          107.2,
          16.7
        ],
        "ganDung": true,
        "moTa": "Năm 1306, công chúa Huyền Trân về làm vợ vua Chăm Pa là Chế Mân; Chế Mân dâng hai châu Ô, Lý làm lễ cưới. Năm sau nhà Trần đổi tên thành châu Thuận, châu Hóa.",
        "nguon": "Toàn thư, Bản kỷ q.6 (năm Bính Ngọ 1306, Đinh Mùi 1307)."
      }
    ]
  },
  {
    "id": "lam-son-le-so",
    "ten": "Nhà Hồ, Lam Sơn và Lê sơ",
    "tenNgan": "Lê sơ",
    "khoang": "1400 – 1527",
    "tomTat": "Hồ Quý Ly lập nhà Hồ, đóng đô ở Tây Đô; năm 1407 nhà Minh chiếm nước. Lê Lợi dấy binh ở Lam Sơn, mười năm sau đánh lui quân Minh; nhà Lê sơ dựng lại nước, tới đời Lê Thánh Tông mở đất xuống vùng Bình Định ngày nay.",
    "khung": [
      104.2,
      13.4,
      109.8,
      22.2
    ],
    "nhanVat": "nguyen-trai",
    "diem": [
      {
        "id": "lam-son",
        "loai": "su-kien",
        "ten": "Lam Sơn",
        "tenNay": "vùng Lam Kinh, tỉnh Thanh Hóa",
        "nam": "1418",
        "toaDo": [
          105.4,
          19.9
        ],
        "ganDung": true,
        "nhanVat": "nguyen-trai",
        "moTa": "Đầu năm 1418, Lê Lợi dấy binh ở Lam Sơn, xưng Bình Định vương. Nguyễn Trãi về theo nghĩa quân, bày mưu cho Lê Lợi trong những năm đánh quân Minh.",
        "nguon": "Toàn thư, Bản kỷ q.10 (năm Mậu Tuất 1418); Lam Sơn thực lục."
      },
      {
        "id": "chi-lang-1427",
        "loai": "tran",
        "ten": "Chi Lăng – Xương Giang",
        "tenNay": "ải Chi Lăng, tỉnh Lạng Sơn (Xương Giang nay thuộc tỉnh Bắc Ninh)",
        "nam": "1427",
        "toaDo": [
          106.58,
          21.66
        ],
        "ganDung": true,
        "nhanVat": "nguyen-trai",
        "moTa": "Mùa thu năm 1427, viện binh Minh do Liễu Thăng cầm sang theo đường Lạng Sơn; Liễu Thăng tử trận ở ải Chi Lăng, quân Minh tan ở Xương Giang. Quân Minh ở Đông Quan xin giảng hòa rút về.",
        "nguon": "Toàn thư, Bản kỷ q.10; Cương mục, Chính biên q.14; Bình Ngô đại cáo."
      },
      {
        "id": "dong-kinh-1428",
        "loai": "kinh-do",
        "ten": "Đông Kinh",
        "tenNay": "Hoàng thành Thăng Long, thành phố Hà Nội",
        "nam": "1428",
        "toaDo": [
          105.84,
          21.035
        ],
        "ganDung": false,
        "nhanVat": "nguyen-trai",
        "moTa": "Năm 1428, Lê Lợi lên ngôi ở Đông Kinh (Thăng Long), mở nhà Lê. Nguyễn Trãi viết Bình Ngô đại cáo, tuyên cáo việc đánh lui quân Minh.",
        "nguon": "Toàn thư, Bản kỷ q.10 (năm Mậu Thân 1428, có chép Bình Ngô đại cáo)."
      },
      {
        "id": "con-son",
        "loai": "dia-danh",
        "ten": "Côn Sơn",
        "tenNay": "Côn Sơn, thành phố Hải Phòng",
        "nam": "khoảng 1437 – 1440",
        "toaDo": [
          106.39,
          21.15
        ],
        "ganDung": false,
        "nhanVat": "nguyen-trai",
        "moTa": "Nơi Nguyễn Trãi lui về ở những năm cuối đời, để lại bài \"Côn Sơn ca\". Năm 1442 ông bị khép tội trong vụ án Lệ Chi viên.",
        "nguon": "Ức Trai thi tập, bài Côn Sơn ca; Toàn thư, Bản kỷ q.11."
      },
      {
        "id": "cha-ban",
        "loai": "tran",
        "ten": "Thành Chà Bàn",
        "tenNay": "thành Đồ Bàn, tỉnh Gia Lai (đất Bình Định cũ)",
        "nam": "1471",
        "toaDo": [
          109.07,
          13.92
        ],
        "ganDung": false,
        "moTa": "Năm 1471, vua Lê Thánh Tông đem quân đánh Chăm Pa, hạ kinh thành Chà Bàn (Vijaya), bắt vua Chăm Pa là Trà Toàn. Vùng đất mới được đặt làm đạo Quảng Nam.",
        "nguon": "Toàn thư, Bản kỷ q.12 (năm Tân Mão 1471)."
      }
    ]
  },
  {
    "id": "trinh-nguyen",
    "ten": "Lê – Mạc, Trịnh – Nguyễn",
    "tenNgan": "Trịnh – Nguyễn",
    "khoang": "1527 – 1771",
    "tomTat": "Nhà Mạc thay nhà Lê, rồi Lê trung hưng giành lại Thăng Long; từ năm 1627 họ Trịnh ở Đàng Ngoài và họ Nguyễn ở Đàng Trong đánh nhau, sau lấy sông Gianh làm ranh giới. Chúa Nguyễn mở đất về phương Nam; Đàng Trong buôn bán đường biển và có đội Hoàng Sa ra khai thác sản vật ngoài khơi.",
    "khung": "toan-quoc",
    "diem": [
      {
        "id": "thang-long-mac",
        "loai": "kinh-do",
        "ten": "Thăng Long",
        "tenNay": "Hoàng thành Thăng Long, thành phố Hà Nội",
        "nam": "1527",
        "toaDo": [
          105.84,
          21.035
        ],
        "ganDung": false,
        "moTa": "Năm 1527, Mạc Đăng Dung lên ngôi ở Thăng Long, lập nhà Mạc. Năm 1592, quân Lê – Trịnh lấy lại Thăng Long; vua Lê ở ngôi, chúa Trịnh nắm quyền.",
        "nguon": "Toàn thư, Bản kỷ q.15 (năm Đinh Hợi 1527) và q.17 (năm Nhâm Thìn 1592)."
      },
      {
        "id": "song-gianh",
        "loai": "dia-danh",
        "ten": "Sông Gianh – Lũy Thầy",
        "tenNay": "sông Gianh, tỉnh Quảng Trị (đất Quảng Bình cũ)",
        "nam": "1627 – 1672",
        "toaDo": [
          106.47,
          17.7
        ],
        "ganDung": true,
        "moTa": "Từ năm 1627 tới năm 1672, quân Trịnh và quân Nguyễn đánh nhau bảy lần quanh vùng này; chúa Nguyễn đắp Lũy Thầy theo mưu của Đào Duy Từ. Sau trận năm 1672, hai bên lấy sông Gianh làm ranh giới.",
        "nguon": "Thực lục, Tiền biên q.2 – q.5; Phủ biên tạp lục q.1."
      },
      {
        "id": "hoi-an",
        "loai": "dia-danh",
        "ten": "Hội An",
        "tenNay": "Hội An, thành phố Đà Nẵng",
        "nam": "thế kỷ XVII – XVIII",
        "toaDo": [
          108.33,
          15.88
        ],
        "ganDung": false,
        "moTa": "Thương cảng lớn nhất Đàng Trong, nơi thuyền buôn Nhật Bản, Hoa, Bồ Đào Nha, Hà Lan tới mua bán; người Nhật và người Hoa lập phố riêng.",
        "nguon": "Phủ biên tạp lục (Lê Quý Đôn), q.2; Hải ngoại kỷ sự (Thích Đại Sán)."
      },
      {
        "id": "doi-hoang-sa",
        "loai": "su-kien",
        "ten": "Đội Hoàng Sa",
        "tenNay": "quần đảo Hoàng Sa, thành phố Đà Nẵng",
        "nam": "thế kỷ XVII – XVIII",
        "toaDo": [
          112,
          16.5
        ],
        "ganDung": true,
        "moTa": "Chúa Nguyễn lập đội Hoàng Sa, lấy người xã An Vĩnh (nay là đảo Lý Sơn, tỉnh Quảng Ngãi), mỗi năm ra quần đảo Hoàng Sa thu hải vật và hàng hóa từ thuyền đắm. Chấm đặt giữa quần đảo vì đội đi khắp các đảo.",
        "nguon": "Phủ biên tạp lục q.2."
      },
      {
        "id": "gia-dinh",
        "loai": "su-kien",
        "ten": "Gia Định",
        "tenNay": "Thành phố Hồ Chí Minh",
        "nam": "1698",
        "toaDo": [
          106.7,
          10.78
        ],
        "ganDung": true,
        "moTa": "Năm 1698, Nguyễn Hữu Cảnh vào kinh lược, lập phủ Gia Định, đặt dinh, huyện. Vùng này đã có người Khmer sinh sống; người Việt và người Hoa tới khai khẩn từ thế kỷ XVII.",
        "nguon": "Thực lục, Tiền biên q.7 (năm Mậu Dần 1698); Gia Định thành thông chí (Trịnh Hoài Đức)."
      },
      {
        "id": "ha-tien",
        "loai": "dia-danh",
        "ten": "Hà Tiên",
        "tenNay": "Hà Tiên, tỉnh An Giang",
        "nam": "1708",
        "toaDo": [
          104.48,
          10.38
        ],
        "ganDung": false,
        "moTa": "Mạc Cửu, người Hoa, tới khai phá đất Hà Tiên, lập phố chợ. Năm 1708 ông xin thuộc về chúa Nguyễn, được phong tổng binh trấn Hà Tiên.",
        "nguon": "Thực lục, Tiền biên q.8 (năm Mậu Tý 1708); Gia Định thành thông chí."
      }
    ]
  },
  {
    "id": "tay-son",
    "ten": "Tây Sơn",
    "tenNgan": "Tây Sơn",
    "khoang": "1771 – 1802",
    "tomTat": "Ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ dấy binh ở Tây Sơn, lật đổ chúa Nguyễn rồi chúa Trịnh. Nguyễn Huệ đánh tan quân Xiêm năm 1785 và quân Thanh năm 1789, lên ngôi hoàng đế với niên hiệu Quang Trung.",
    "khung": "toan-quoc",
    "nhanVat": "quang-trung",
    "diem": [
      {
        "id": "tay-son-ap",
        "loai": "su-kien",
        "ten": "Ấp Tây Sơn",
        "tenNay": "vùng Tây Sơn, tỉnh Gia Lai (đất Bình Định cũ)",
        "nam": "1771",
        "toaDo": [
          108.92,
          13.96
        ],
        "ganDung": true,
        "nhanVat": "quang-trung",
        "moTa": "Năm 1771, ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ dấy binh ở ấp Tây Sơn, vùng đất trung du phía tây phủ Quy Nhơn.",
        "nguon": "Liệt truyện, Sơ tập q.30 (Nguyễn Văn Nhạc, Nguyễn Văn Huệ)."
      },
      {
        "id": "rach-gam",
        "loai": "tran",
        "ten": "Rạch Gầm – Xoài Mút",
        "tenNay": "sông Tiền, đoạn Rạch Gầm – Xoài Mút, tỉnh Đồng Tháp (đất Tiền Giang cũ)",
        "nam": "1785",
        "toaDo": [
          106.3,
          10.33
        ],
        "ganDung": true,
        "nhanVat": "quang-trung",
        "moTa": "Đầu năm 1785, Nguyễn Huệ phục binh trên khúc sông Tiền từ Rạch Gầm tới Xoài Mút, đánh tan thủy quân Xiêm sang giúp Nguyễn Ánh.",
        "nguon": "Liệt truyện, Sơ tập q.30; Gia Định thành thông chí."
      },
      {
        "id": "nui-ban",
        "loai": "su-kien",
        "ten": "Núi Bân, Phú Xuân",
        "tenNay": "núi Bân, thành phố Huế",
        "nam": "1788",
        "toaDo": [
          107.585,
          16.44
        ],
        "ganDung": true,
        "nhanVat": "quang-trung",
        "moTa": "Cuối năm 1788, nghe quân Thanh đã vào Thăng Long, Nguyễn Huệ lập đàn ở núi Bân lên ngôi hoàng đế, đặt niên hiệu Quang Trung, rồi đem quân ra Bắc.",
        "nguon": "Hoàng Lê nhất thống chí hồi 14; Liệt truyện, Sơ tập q.30."
      },
      {
        "id": "ngoc-hoi-1789",
        "loai": "tran",
        "ten": "Ngọc Hồi – Đống Đa",
        "tenNay": "Ngọc Hồi và Đống Đa, thành phố Hà Nội",
        "nam": "1789",
        "toaDo": [
          105.84,
          20.93
        ],
        "ganDung": true,
        "nhanVat": "quang-trung",
        "moTa": "Rạng sáng mùng 5 Tết Kỷ Dậu (30/01/1789), quân Tây Sơn phá đồn Ngọc Hồi; cùng ngày một cánh quân khác phá đồn Khương Thượng ở Đống Đa. Quân Thanh bỏ Thăng Long chạy về nước.",
        "nguon": "Hoàng Lê nhất thống chí hồi 14; Cương mục, Chính biên q.47; Liệt truyện, Sơ tập q.30."
      }
    ]
  },
  {
    "id": "nha-nguyen",
    "ten": "Nhà Nguyễn",
    "tenNgan": "Nguyễn",
    "khoang": "1802 – 1857",
    "tomTat": "Nguyễn Ánh lên ngôi năm 1802, niên hiệu Gia Long, đóng đô ở Phú Xuân; nước có tên Việt Nam từ năm 1804, Đại Nam từ năm 1838. Các vua đầu triều đặt lại tỉnh, đào kênh ở miền Tây và cho thủy quân ra Hoàng Sa đo vẽ, cắm mốc.",
    "khung": "toan-quoc",
    "diem": [
      {
        "id": "kinh-thanh-hue",
        "loai": "kinh-do",
        "ten": "Kinh thành Huế",
        "tenNay": "Kinh thành Huế, thành phố Huế",
        "nam": "1805",
        "toaDo": [
          107.577,
          16.468
        ],
        "ganDung": false,
        "moTa": "Năm 1804, vua Gia Long đặt quốc hiệu Việt Nam; năm sau khởi công xây kinh thành Huế. Năm 1838, vua Minh Mạng đổi quốc hiệu là Đại Nam.",
        "nguon": "Thực lục, Chính biên đệ nhất kỷ (năm Giáp Tý 1804, Ất Sửu 1805); Chính biên đệ nhị kỷ (năm Mậu Tuất 1838)."
      },
      {
        "id": "ha-noi-1831",
        "loai": "su-kien",
        "ten": "Tỉnh Hà Nội",
        "tenNay": "thành phố Hà Nội",
        "nam": "1831",
        "toaDo": [
          105.85,
          21.03
        ],
        "ganDung": false,
        "moTa": "Năm 1831, vua Minh Mạng chia đặt lại các tỉnh ở Bắc Kỳ, lập tỉnh Hà Nội, lấy thành Thăng Long cũ làm tỉnh lỵ.",
        "nguon": "Thực lục, Chính biên đệ nhị kỷ (năm Tân Mão 1831)."
      },
      {
        "id": "hoang-sa-1836",
        "loai": "su-kien",
        "ten": "Hoàng Sa, 1836",
        "tenNay": "quần đảo Hoàng Sa, thành phố Đà Nẵng",
        "nam": "1836",
        "toaDo": [
          112,
          16.5
        ],
        "ganDung": true,
        "moTa": "Năm 1836, vua Minh Mạng sai suất đội thủy quân Phạm Hữu Nhật đem thuyền ra Hoàng Sa, dựng bia, cắm mốc và đo vẽ các đảo. Chấm đặt giữa quần đảo vì sử không ghi đảo nào.",
        "nguon": "Thực lục, Chính biên đệ nhị kỷ q.165; Khâm định Đại Nam hội điển sự lệ q.221."
      },
      {
        "id": "vinh-te",
        "loai": "dia-danh",
        "ten": "Kênh Vĩnh Tế",
        "tenNay": "kênh Vĩnh Tế, tỉnh An Giang",
        "nam": "1819 – 1824",
        "toaDo": [
          105,
          10.65
        ],
        "ganDung": true,
        "moTa": "Kênh nối Châu Đốc với Hà Tiên, đào từ năm 1819 tới năm 1824 dưới sự trông coi của Nguyễn Văn Thoại; dân phu gồm người Việt và người Khmer. Chấm đặt ở khúc gần Châu Đốc vì con kênh dài gần 90 km.",
        "nguon": "Thực lục, Chính biên đệ nhất kỷ (năm Kỷ Mão 1819) và đệ nhị kỷ (năm Giáp Thân 1824); Đại Nam nhất thống chí, tỉnh An Giang."
      }
    ]
  },
  {
    "id": "ngay-nay",
    "ten": "Việt Nam ngày nay",
    "tenNgan": "Ngày nay",
    "khoang": "Ngày nay",
    "tomTat": "Lãnh thổ Việt Nam ngày nay, gồm đất liền, vùng biển và các đảo, quần đảo Hoàng Sa và quần đảo Trường Sa.",
    "khung": "toan-quoc",
    "diem": []
  }
];
