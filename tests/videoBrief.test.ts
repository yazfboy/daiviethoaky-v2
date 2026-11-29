import { describe, expect, it } from "vitest";
import { sanitizeBrief, type VideoBrief } from "@/lib/videoProtocol";
import { KeyPool } from "@/lib/server/keyPool";
import { signBrief, verifyBrief } from "@/lib/server/video/briefSign";
import { callVideoModel, newCallStats, type VideoModelCall } from "@/lib/server/video/videoAi";
import { cacheKey } from "@/lib/server/video/videoCache";

const BRIEF: VideoBrief = { query: "Quang Trung trận Ngọc Hồi Đống Đa", years: ["1789"], avoid: ["938"], topicId: "ngoc-hoi-dong-da" };

describe("đề bài tìm video", () => {
  it("bỏ từ khóa 'cần tránh' có ngay trong từ khóa tìm (AI ghi nhầm đối thủ của chính sự kiện)", () => {
    expect(sanitizeBrief({ query: "Quang Trung đại phá quân Thanh trận Ngọc Hồi", years: ["1789"], avoid: ["quân Thanh", "1288"] })?.avoid).toEqual(["1288"]);
  });
  it("giữ mã chủ đề hợp lệ, bỏ mã lạ", () => {
    expect(sanitizeBrief({ ...BRIEF })?.topicId).toBe("ngoc-hoi-dong-da");
    expect(sanitizeBrief({ ...BRIEF, topicId: "<script>" })?.topicId).toBeUndefined();
  });
  it("làm sạch lần hai không đổi kết quả (chữ ký server và trình duyệt khớp nhau)", () => {
    const once = sanitizeBrief({ query: "  Nguyễn Huệ  trận Rạch Gầm ", years: ["1785", "x"], avoid: ["quân Thanh", "Rạch Gầm"] })!;
    expect(sanitizeBrief(once)).toEqual(once);
  });
});

describe("chữ ký đề bài", () => {
  it("đúng nhân vật, câu hỏi, đề bài thì nhận; sửa bất cứ phần nào thì từ chối", () => {
    const q = "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.";
    const sig = signBrief("quang-trung", q, BRIEF);
    expect(verifyBrief("quang-trung", q, BRIEF, sig)).toBe(true);
    expect(verifyBrief("ngo-quyen", q, BRIEF, sig)).toBe(false);
    expect(verifyBrief("quang-trung", "câu khác", BRIEF, sig)).toBe(false);
    expect(verifyBrief("quang-trung", q, { ...BRIEF, topicId: "bach-dang-938" }, sig)).toBe(false);
    expect(verifyBrief("quang-trung", q, { ...BRIEF, query: "đề bài tùy ý" }, sig)).toBe(false);
    expect(verifyBrief("quang-trung", q, BRIEF, undefined)).toBe(false);
    expect(verifyBrief("quang-trung", q, BRIEF, "x".repeat(43))).toBe(false);
  });
});

describe("khóa bộ nhớ đệm", () => {
  it("câu hỏi khớp chủ đề trong kho: khóa theo chủ đề, không phụ thuộc cách AI viết từ khóa", () => {
    expect(cacheKey("quang-trung", BRIEF)).toBe(cacheKey("quang-trung", { ...BRIEF, query: "Quang Trung đại phá quân Thanh Ngọc Hồi" }));
    expect(cacheKey("quang-trung", BRIEF)).not.toBe(cacheKey("nguyen-trai", BRIEF));
    const { topicId: _t, ...noTopic } = BRIEF;
    expect(cacheKey("quang-trung", noTopic)).not.toBe(cacheKey("quang-trung", { ...noTopic, query: "Hịch tướng sĩ" }));
  });
});

describe("ngân sách thời gian khi gọi model xem video", () => {
  it("mỗi lần thử lại chỉ dùng phần thời gian còn lại của cả lượt", async () => {
    const call: VideoModelCall = (_k, req) => new Promise((_, reject) => req.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    const t0 = Date.now();
    const stats = newCallStats();
    const text = await callVideoModel(
      { videoId: "rUZ9NkpgDuM", fps: 0.5, prompt: "p", schema: {} },
      { call, model: "m", pool: new KeyPool(["a", "b", "c"]), timeoutMs: 400, deadline: Date.now() + 900, stats },
    );
    expect(text).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1_300);
    expect(stats.calls).toBeLessThan(3);
  });
});
