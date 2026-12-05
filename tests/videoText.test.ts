import { describe, expect, it } from "vitest";
import { formatClock, parseClock, sanitizeVideoClip, thumbnailUrl, watchUrl } from "@/lib/media/video";
import { Bm25, foldVi, hasPhrase, looksHistorical, parseIsoDuration, searchTerms } from "@/lib/media/videoText";
import { sanitizeBrief } from "@/lib/videoProtocol";

describe("chuẩn hóa tiếng Việt", () => {
  it("bỏ dấu, đ → d, chữ thường", () => {
    expect(foldVi("Bạch Đằng – Đống Đa")).toBe("bach dang – dong da");
    expect(foldVi("Nguyễn Trãi")).toBe("nguyen trai");
  });
  it("từ khóa gồm âm tiết và cặp âm tiết liền nhau, bỏ từ dừng", () => {
    const t = searchTerms("Ngô Quyền và trận Bạch Đằng năm 938");
    expect(t).toContain("bach_dang");
    expect(t).toContain("ngo_quyen");
    expect(t).toContain("938");
    expect(t).not.toContain("va");
  });
  it("so cụm từ theo ranh giới âm tiết", () => {
    expect(hasPhrase(foldVi("Trận Bạch Đằng năm 1288"), "1288")).toBe(true);
    expect(hasPhrase(foldVi("Quân Nguyên Mông"), "quân Nguyên")).toBe(true);
    expect(hasPhrase(foldVi("Nguyên Mông"), "Nam Hán")).toBe(false);
    expect(hasPhrase(foldVi("12880"), "1288")).toBe(false);
  });
});

describe("BM25", () => {
  const docs = [
    { title: "Ngô Quyền: Người đặt nền móng cho độc lập tự chủ", text: "trận Bạch Đằng năm 938 đánh quân Nam Hán" },
    { title: "Trần Hưng Đạo - Anh hùng kiệt xuất", text: "chiến thắng Bạch Đằng năm 1288 quân Nguyên" },
    { title: "Dự báo thời tiết hôm nay", text: "Hà Nội nắng hanh" },
  ];
  it("tài liệu khớp cụm tên riêng xếp trên", () => {
    const s = new Bm25(docs).score("Ngô Quyền trận Bạch Đằng 938");
    expect(s.get(0)!.score).toBeGreaterThan(s.get(1)!.score);
    expect(s.has(2)).toBe(false);
    expect(s.get(0)!.pairs).toBeGreaterThanOrEqual(2);
  });
});

describe("lọc video có dấu hiệu lịch sử", () => {
  it.each([
    ["Hoàng đế Quang Trung – Vị anh hùng áo vải", ""],
    ["Lễ hội Gò Đống Đa", ""],
    ["Về thăm Chí Linh", "di tích Côn Sơn Kiếp Bạc"],
  ])("'%s' được giữ", (title, desc) => expect(looksHistorical(title, desc)).toBe(true));
  it.each([
    ["Dự báo thời tiết hôm nay 28/11", "Hà Nội nắng hanh"],
    ["Trận đấu bóng đá tối nay", "vừa kết thúc"],
    // Phase 7: so có dấu, bỏ địa chỉ, bỏ chữ ký kênh, cụm chung đứng một mình không đủ.
    ["Lễ hội đền Hát Môn xuân Bính Ngọ", ""],
    ["Cuộc gặp chưa từng có tiền lệ", ""],
    ["Tăng tốc thi công cầu Trần Hưng Đạo", ""],
    ["Giao thông trên đường Nguyễn Trãi", ""],
    ["Phường Đống Đa chung tay vì người nghèo", ""],
    ["Hà Nội bố trí điểm trông giữ xe", "Bảo tàng Hà Nội mở cửa.\n----\nĐài PT-TH Hà Nội: Số 3-5 Huỳnh Thúc Kháng, Đống Đa, Hà Nội"],
    ["Lễ hội hoa xuân", "bảo tàng mở cửa"],
    ["Bàn giao ngôi nhà đầu tiên trong 'Chiến dịch Quang Trung'", ""],
    ["Tàu hộ vệ tên lửa 015-Trần Hưng Đạo tuần tra chung", ""],
    ["Điểm Tin Chiều 30/6: Hội nghị toàn quốc triển khai nghị quyết", "Tin khác: dâng hương tưởng niệm Hưng Đạo Đại Vương."],
  ])("'%s' bị bỏ", (title, desc) => expect(looksHistorical(title, desc)).toBe(false));
  it("video ngắn dưới 5 phút phải có tên lịch sử ngay trong tiêu đề", () => {
    const desc = "Lễ hội tại cụm di tích Từ Lương Xâm, nơi thờ Ngô Quyền với chiến thắng Bạch Đằng lịch sử.";
    expect(looksHistorical("Chuẩn bị cho Lễ hội Từ Lương Xâm", desc, 123)).toBe(false);
    expect(looksHistorical("Chuẩn bị cho Lễ hội Từ Lương Xâm", desc, 900)).toBe(true);
    expect(looksHistorical("Chuẩn bị cho Lễ hội Từ Lương Xâm", desc)).toBe(true);
    expect(looksHistorical("Ấn tượng Côn Sơn", "Khu di tích Côn Sơn mùa lễ hội", 172)).toBe(true);
  });
  it("giữ video nói về nhân vật, di tích", () => {
    expect(looksHistorical("Nguyễn Trãi và Bình Ngô đại cáo", "")).toBe(true);
    expect(looksHistorical("Dấu ấn lịch sử di tích thành Cổ Loa", "")).toBe(true);
    expect(looksHistorical("Dâng hương đầu xuân", "Đoàn công tác dâng hương tại đền thờ Trần Hưng Đạo")).toBe(true);
    // Bản tin tổng hợp: tên lịch sử trong tiêu đề thì giữ.
    expect(looksHistorical("Bản tin tối 2/9: Khai hội kỷ niệm chiến thắng Ngọc Hồi - Đống Đa", "")).toBe(true);
  });
});

describe("thời lượng và mốc giờ", () => {
  it("đọc thời lượng ISO 8601 của YouTube", () => {
    expect(parseIsoDuration("PT14M58S")).toBe(898);
    expect(parseIsoDuration("PT1H2M3S")).toBe(3723);
    expect(parseIsoDuration("PT45S")).toBe(45);
    expect(parseIsoDuration("P0D")).toBe(0);
    expect(parseIsoDuration("abc")).toBeNull();
  });
  it("định dạng và đọc mm:ss", () => {
    expect(formatClock(592)).toBe("09:52");
    expect(formatClock(3723)).toBe("1:02:03");
    expect(parseClock("09:52")).toBe(592);
    expect(parseClock("1:02:03")).toBe(3723);
    expect(parseClock("75")).toBe(75);
    expect(parseClock("9:75")).toBeNull();
    expect(parseClock("abc")).toBeNull();
  });
  it("link gốc đúng mốc, ảnh xem trước từ i.ytimg.com", () => {
    expect(watchUrl("rUZ9NkpgDuM", 592)).toBe("https://www.youtube.com/watch?v=rUZ9NkpgDuM&t=592s");
    expect(thumbnailUrl("rUZ9NkpgDuM")).toBe("https://i.ytimg.com/vi/rUZ9NkpgDuM/hqdefault.jpg");
  });
});

describe("kiểm dữ liệu từ ngoài vào", () => {
  const ok = {
    kind: "video",
    videoId: "rUZ9NkpgDuM",
    start: 592,
    end: 642,
    nature: "dung-lai",
    caption: "Cảnh dựng lại trận Ngọc Hồi – Đống Đa.",
    channel: "HTV - Đài Hà Nội",
    title: "Hoàng đế Quang Trung",
    embeddable: true,
  };
  it("đoạn video hợp lệ giữ nguyên, dữ liệu lạ thì bỏ", () => {
    expect(sanitizeVideoClip(ok)).toEqual(ok);
    expect(sanitizeVideoClip({ ...ok, videoId: "x" })).toBeNull();
    expect(sanitizeVideoClip({ ...ok, end: 500 })).toBeNull();
    expect(sanitizeVideoClip({ ...ok, nature: "phim-truyen" })).toBeNull();
    expect(sanitizeVideoClip({ ...ok, caption: "" })).toBeNull();
    expect(sanitizeVideoClip({ ...ok, end: 592 + 600 })).toBeNull();
    expect(sanitizeVideoClip({ kind: "video", id: 3 })).toBeNull();
  });
  it("đề bài tìm video: cắt gọn, năm chỉ nhận số, thiếu từ khóa thì bỏ", () => {
    expect(sanitizeBrief({ query: "  Ngô Quyền   trận Bạch Đằng ", years: ["938", "năm 938", 938], avoid: ["1288", "1288", "quân Nguyên"] })).toEqual({
      query: "Ngô Quyền trận Bạch Đằng",
      years: ["938"],
      avoid: ["1288", "quân Nguyên"],
    });
    expect(sanitizeBrief({ query: "ab" })).toBeNull();
    expect(sanitizeBrief(null)).toBeNull();
  });
});

describe("chữ AI viết và trọng tâm đề bài (Phase 4 bản sửa)", () => {
  it("nhận ra chú thích mất dấu, không nhầm câu ít dấu tự nhiên", async () => {
    const { lacksDiacritics } = await import("@/lib/media/videoText");
    expect(lacksDiacritics("Doan phim hoat hinh ve Nguyen Trai viet Binh Ngô dai cao.")).toBe(true);
    expect(lacksDiacritics("Đoạn phim tái hiện trận Bạch Đằng năm 938.")).toBe(false);
    expect(lacksDiacritics("Cảnh quay Lam Kinh ngày nay")).toBe(false);
    expect(lacksDiacritics("Di tích Lam Kinh")).toBe(false);
    expect(lacksDiacritics("Video HTV về Côn Sơn")).toBe(false);
  });
  it("lấy trọng tâm: bỏ tên nhân vật, tách cụm dài, dùng tên gọi khác", async () => {
    const { focusTerms } = await import("@/lib/media/videoText");
    expect(focusTerms("Trần Hưng Đạo Vạn Kiếp nơi đóng quân", "Trần Hưng Đạo")).toEqual([["van kiep", "kiep bac"]]);
    expect(focusTerms("Quang Trung đại phá quân Thanh trận Ngọc Hồi Đống Đa", "Quang Trung")).toEqual([["ngoc hoi"], ["dong da"]]);
    expect(focusTerms("Nguyễn Huệ trận Rạch Gầm Xoài Mút", "Quang Trung")).toEqual([["rach gam"], ["xoai mut"]]);
    expect(focusTerms("Ngô Quyền dung mạo", "Ngô Quyền")).toEqual([]);
    expect(focusTerms("Hội nghị Diên Hồng", "Trần Hưng Đạo")).toEqual([["dien hong"]]);
  });
});
