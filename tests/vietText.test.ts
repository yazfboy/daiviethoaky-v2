import { describe, expect, it } from "vitest";
import { foldVi, lacksDiacritics, syllables } from "@/lib/vietText";
import { formatClock, sanitizeVideoClip, watchUrl } from "@/lib/media/video";

describe("chữ tiếng Việt", () => {
  it("bỏ dấu, đ → d, chữ thường", () => {
    expect(foldVi("Bạch Đằng – Đống Đa")).toBe("bach dang – dong da");
    expect(foldVi("Nguyễn Trãi")).toBe("nguyen trai");
    expect(syllables("Trận Bạch Đằng năm 938")).toEqual(["tran", "bach", "dang", "nam", "938"]);
  });
  it("nhận ra chữ mất dấu, không nhầm câu ít dấu tự nhiên", () => {
    expect(lacksDiacritics("Doan phim hoat hinh ve Nguyen Trai viet Binh Ngô dai cao.")).toBe(true);
    expect(lacksDiacritics("Đoạn phim tái hiện trận Bạch Đằng năm 938.")).toBe(false);
    expect(lacksDiacritics("Cảnh quay Lam Kinh ngày nay")).toBe(false);
    expect(lacksDiacritics("Di tích Lam Kinh")).toBe(false);
    expect(lacksDiacritics("Video HTV về Côn Sơn")).toBe(false);
  });
});

describe("video cũ trong lịch sử (Phase 8: chỉ còn thẻ link)", () => {
  const clip = {
    kind: "video",
    videoId: "abcdefghijk",
    start: 83,
    end: 140,
    nature: "phim-tai-lieu",
    caption: "Sơ đồ trận Bạch Đằng năm 938.",
    channel: "Kênh thử",
    title: "Trận Bạch Đằng",
    embeddable: true,
  };
  it("đọc lại đoạn video hợp lệ, bỏ dữ liệu lạ", () => {
    expect(sanitizeVideoClip(clip)).toEqual(clip);
    expect(sanitizeVideoClip({ ...clip, videoId: "x" })).toBeNull();
    expect(sanitizeVideoClip({ ...clip, end: 10 })).toBeNull();
    expect(sanitizeVideoClip({ ...clip, nature: "la" })).toBeNull();
    expect(sanitizeVideoClip(null)).toBeNull();
  });
  it("link mở YouTube đúng mốc", () => {
    expect(watchUrl("abcdefghijk", 83)).toBe("https://www.youtube.com/watch?v=abcdefghijk&t=83s");
    expect(watchUrl("abcdefghijk", 0)).toBe("https://www.youtube.com/watch?v=abcdefghijk");
    expect(formatClock(83)).toBe("01:23");
    expect(formatClock(3725)).toBe("1:02:05");
  });
});
