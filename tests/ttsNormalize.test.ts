import { describe, expect, it } from "vitest";
import { extractSpeakChunks, normalizeForTts, numberToVietnamese } from "@/lib/ttsNormalize";

describe("numberToVietnamese", () => {
  it("đọc đúng các năm lịch sử cốt lõi của 4 nhân vật", () => {
    expect(numberToVietnamese(938)).toBe("chín trăm ba mươi tám");
    expect(numberToVietnamese(939)).toBe("chín trăm ba mươi chín");
    expect(numberToVietnamese(1009)).toBe("một nghìn không trăm linh chín");
    expect(numberToVietnamese(1010)).toBe("một nghìn không trăm mười");
    expect(numberToVietnamese(1258)).toBe("một nghìn hai trăm năm mươi tám");
    expect(numberToVietnamese(1285)).toBe("một nghìn hai trăm tám mươi lăm");
    expect(numberToVietnamese(1288)).toBe("một nghìn hai trăm tám mươi tám");
    expect(numberToVietnamese(1300)).toBe("một nghìn ba trăm");
    expect(numberToVietnamese(1427)).toBe("một nghìn bốn trăm hai mươi bảy");
    expect(numberToVietnamese(1789)).toBe("một nghìn bảy trăm tám mươi chín");
  });

  it("đọc đúng số mốt, lăm và hàng trăm nghìn", () => {
    expect(numberToVietnamese(21)).toBe("hai mươi mốt");
    expect(numberToVietnamese(15)).toBe("mười lăm");
    expect(numberToVietnamese(100_000)).toBe("một trăm nghìn");
  });
});

describe("normalizeForTts", () => {
  it("bỏ toàn bộ ký hiệu Markdown, emoji, URL và giữ tên riêng/từ Hán Việt", () => {
    const raw = "**Trận Bạch Đằng (1288)** — quân *Nguyên Mông* do Ô Mã Nhi cầm đầu bị phá tan 🔥 https://example.com `code` #tieu-de";
    const out = normalizeForTts(raw, "tran-hung-dao");
    expect(out).not.toMatch(/[*_`#~🔥]|https?:/);
    expect(out).toContain("Bạch Đằng");
    expect(out).toContain("Ô Mã Nhi");
    expect(out).toContain("một nghìn hai trăm tám mươi tám");
  });

  it("chuyển khoảng năm, thế kỷ La Mã, ngày/tháng và số có dấu chấm hàng nghìn", () => {
    const raw = "Từ 1287–1288 ở thế kỷ XIII, ngày 5/1 có 100.000 quân tiến ra Bắc.";
    const out = normalizeForTts(raw);
    expect(out).toContain("một nghìn hai trăm tám mươi bảy đến một nghìn hai trăm tám mươi tám");
    expect(out).toContain("thế kỷ thứ mười ba");
    expect(out).toContain("năm tháng một");
    expect(out).toContain("một trăm nghìn");
  });

  it("không lặp chữ 'thứ' khi câu đã có 'thế kỷ thứ XIII'", () => {
    const out = normalizeForTts("Ở thế kỷ thứ XVIII, vua Quang Trung đại phá quân Thanh.");
    expect(out).toContain("thế kỷ thứ mười tám");
    expect(out).not.toContain("thứ thứ");
  });

  it("áp dụng lưới an toàn xưng hô của Nguyễn Trãi trước khi đọc", () => {
    const out = normalizeForTts("Ta khuyên hiền hữu giữ lòng nhân nghĩa.", "nguyen-trai");
    expect(out).toContain("Lão phu khuyên hiền hữu");
  });
});

describe("extractSpeakChunks", () => {
  it("tách ngay câu đầu tiên khi đủ dài để bắt đầu đọc sớm", () => {
    const text =
      "Tháng Ba năm 1288, quân ta phá tan thủy binh Nguyên Mông trên sông Bạch Đằng. " +
      "Ô Mã Nhi bị bắt sống tại trận.";
    const r = extractSpeakChunks(text, 0, false);
    expect(r.chunks).toHaveLength(1);
    expect(r.chunks[0]).toContain("Bạch Đằng.");
    expect(r.nextOffset).toBeGreaterThan(50);
  });

  it("gom các câu tiếp theo lại và đẩy hết phần đuôi khi final = true", () => {
    const s1 = "Tháng Ba năm 1288, quân ta phá tan giặc trên sông Bạch Đằng. ";
    const s2 = "Tướng sĩ đồng lòng đánh kẹp hai bên. ";
    const s3 = "Giang sơn xã tắc được giữ vững.";
    const r1 = extractSpeakChunks(s1 + s2 + s3, 0, false);
    expect(r1.chunks[0]).toBe(s1.trim());

    const r2 = extractSpeakChunks(s1 + s2 + s3, r1.nextOffset, true);
    expect(r2.chunks.join(" ")).toBe((s2 + s3).trim());
    expect(r2.nextOffset).toBe((s1 + s2 + s3).length);
  });
});
