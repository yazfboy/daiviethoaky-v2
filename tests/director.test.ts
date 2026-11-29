import { describe, expect, it } from "vitest";
import type { ChatTurn } from "@/lib/chatProtocol";
import { isSmallTalk } from "@/lib/media/smallTalk";
import {
  buildDirectorPrompt,
  decideShot,
  DIRECTOR_SYSTEM,
  formatDirectorLog,
  parseDecision,
  pickImage,
  responseSchema,
  type DirectorModelCall,
} from "@/lib/server/director";
import { topicsFor } from "@/lib/media/catalog";
import { KeyPool } from "@/lib/server/keyPool";

const ask = (text: string, history: ChatTurn[] = []): ChatTurn[] => [...history, { role: "user", text }];
const pool = (n = 3) => new KeyPool(Array.from({ length: n }, (_, i) => `k${i + 1}`));
const reply = (topic: string, reason = "lý do") => JSON.stringify({ reason, topic });
const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

describe("lọc câu chào hỏi / cảm ơn", () => {
  it.each(["Chào ngài", "Đa tạ ngài", "Cảm ơn tiên sinh nhiều!", "Xin chào bệ hạ ạ", "Vâng", "ok", "Cảm ơn ngài đã kể", "Tạm biệt ngài nhé"])(
    "'%s' là câu xã giao",
    (t) => expect(isSmallTalk(t)).toBe(true),
  );
  it.each(["Chào ngài, kể cho tôi nghe trận Bạch Đằng", "Ngài kể trận Bạch Đằng đi", "Cảm ơn, còn bài Bình Ngô đại cáo thì sao?", "Ngài trông thế nào?", ""])(
    "'%s' không phải câu xã giao",
    (t) => expect(isSmallTalk(t)).toBe(false),
  );
});

describe("đọc quyết định của AI", () => {
  const allowed = new Set(["bach-dang-1288"]);
  it("nhận chủ đề trong danh sách và 'none'", () => {
    expect(parseDecision(reply("bach-dang-1288"), allowed)).toEqual({ topicId: "bach-dang-1288", reason: "lý do" });
    expect(parseDecision(reply("none"), allowed)).toEqual({ topicId: null, reason: "lý do" });
  });
  it("chủ đề ngoài danh sách hoặc JSON hỏng thì không nhận", () => {
    expect(parseDecision(reply("bach-dang-938"), allowed)).toBeNull();
    expect(parseDecision("{không phải json", allowed)).toBeNull();
    expect(parseDecision(JSON.stringify({ reason: "x" }), allowed)).toBeNull();
  });
});

describe("chọn ảnh", () => {
  it("bỏ ảnh đã hiện, hết ảnh thì trả null", () => {
    expect(pickImage("bach-dang-1288", new Set())).toBe("bd1288-coc-btls");
    expect(pickImage("bach-dang-1288", new Set(["bd1288-coc-btls"]))).toBe("bd1288-coc-btlsqs");
    expect(pickImage("co-loa", new Set(["co-loa-luy-thanh"]))).toBeNull();
  });
});

describe("prompt đạo diễn", () => {
  it("chỉ đưa chủ đề của đúng nhân vật, kèm câu hỏi mới nhất và năm hiện tại", () => {
    const p = buildDirectorPrompt("ngo-quyen", ask("Kể trận Bạch Đằng đi"), topicsFor("ngo-quyen"));
    expect(p).toContain("bach-dang-938");
    expect(p).not.toContain("bach-dang-1288");
    expect(p).toContain("năm 939");
    expect(p).toContain("CÂU HỎI MỚI NHẤT CỦA NGƯỜI DÙNG: Kể trận Bạch Đằng đi");
  });
});

describe("decideShot", () => {
  it("câu chào hỏi: không ảnh, không gọi AI", async () => {
    let calls = 0;
    const call: DirectorModelCall = async () => (calls++, reply("bach-dang-1288"));
    const o = await decideShot({ characterId: "tran-hung-dao", messages: ask("Chào ngài"), pool: pool(), call, enabled: true });
    expect(o.shot).toEqual({ kind: "none" });
    expect(o.source).toBe("prefilter");
    expect(calls).toBe(0);
  });

  it("đạo diễn tắt: không ảnh, không gọi AI", async () => {
    let calls = 0;
    const call: DirectorModelCall = async () => (calls++, reply("bach-dang-1288"));
    const o = await decideShot({ characterId: "tran-hung-dao", messages: ask("Kể trận Bạch Đằng"), pool: pool(), call, enabled: false });
    expect(o.shot.kind).toBe("none");
    expect(calls).toBe(0);
  });

  it("AI chọn chủ đề: trả ảnh đầu tiên chưa hiện của chủ đề đó", async () => {
    const call: DirectorModelCall = async (_k, req) => {
      expect(req.topicIds).toContain("bach-dang-1288");
      expect(req.topicIds).not.toContain("binh-ngo-dai-cao");
      return reply("bach-dang-1288");
    };
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng năm 1288"),
      shown: ["bd1288-coc-btls"],
      pool: pool(),
      call,
      enabled: true,
    });
    expect(o.shot).toEqual({ kind: "image", topicId: "bach-dang-1288", mediaId: "bd1288-coc-btlsqs" });
    expect(o.source).toBe("ai");
  });

  it("chủ đề đã hết ảnh mới: không thêm ảnh", async () => {
    const o = await decideShot({
      characterId: "ngo-quyen",
      messages: ask("Kinh đô của ngài ở đâu?"),
      shown: ["co-loa-luy-thanh"],
      pool: pool(),
      call: async () => reply("co-loa"),
      enabled: true,
    });
    expect(o.shot.kind).toBe("none");
    expect(o.topicId).toBe("co-loa");
  });

  it("AI trả chủ đề của nhân vật khác (ngoài danh sách): không ảnh", async () => {
    const o = await decideShot({
      characterId: "ngo-quyen",
      messages: ask("Kể trận Bạch Đằng"),
      pool: pool(),
      call: async () => reply("bach-dang-1288"),
      enabled: true,
    });
    expect(o.shot.kind).toBe("none");
    expect(o.source).toBe("error");
  });

  it("khóa hết hạn mức (429): đổi khóa, khóa lỗi bị cho nghỉ trong pool riêng", async () => {
    const p = pool();
    const used: number[] = [];
    const call: DirectorModelCall = async (k) => {
      used.push(k.index);
      if (used.length === 1) throw httpError(429);
      return reply("bach-dang-1288");
    };
    const o = await decideShot({ characterId: "tran-hung-dao", messages: ask("Kể trận Bạch Đằng 1288"), pool: p, call, enabled: true });
    expect(o.shot.kind).toBe("image");
    expect(used.length).toBe(2);
    expect(p.isResting({ index: used[0], value: `k${used[0]}` })).toBe(true);
  });

  it("mọi khóa lỗi: không ảnh, không ném lỗi", async () => {
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call: async () => {
        throw httpError(503);
      },
      enabled: true,
    });
    expect(o.shot.kind).toBe("none");
    expect(o.source).toBe("error");
    expect(o.attempts).toBe(3);
  });

  it("khóa đầu bị treo: sau thời gian trễ gọi thêm khóa kế, dùng kết quả về trước và hủy yêu cầu treo", async () => {
    let firstAborted = false;
    const call: DirectorModelCall = (k, req) =>
      new Promise((resolve) => {
        if (k.index === 1) {
          req.signal.addEventListener("abort", () => (firstAborted = true));
          return; // treo mãi
        }
        setTimeout(() => resolve(reply("bach-dang-1288")), 20);
      });
    const t0 = Date.now();
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call,
      enabled: true,
      hedgeDelayMs: 100,
    });
    expect(o.shot.kind).toBe("image");
    expect(o.keyIndex).toBe(2);
    expect(o.attempts).toBe(2);
    expect(Date.now() - t0).toBeLessThan(1_000);
    expect(firstAborted).toBe(true);
  });

  it("lần gọi trả JSON hỏng: chờ lần gọi thêm đang chạy thay vì bỏ minh họa (QA Bug #4)", async () => {
    let n = 0;
    const call: DirectorModelCall = async () => {
      const i = n++;
      if (i === 0) {
        await new Promise((r) => setTimeout(r, 120));
        return '{"reason":"cắt giữa chừ';
      }
      await new Promise((r) => setTimeout(r, 200));
      return reply("bach-dang-1288");
    };
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call,
      enabled: true,
      hedgeDelayMs: 50,
    });
    expect(o.shot.kind).toBe("image");
    expect(o.error).toBeUndefined();
  });

  it("lần gọi thứ 2 dùng model dự phòng; model chính không tồn tại thì chuyển sang dự phòng", async () => {
    const models: string[] = [];
    const call: DirectorModelCall = async (_k, req) => {
      models.push(req.model);
      if (req.model === "chinh") throw httpError(404);
      return reply("bach-dang-1288");
    };
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call,
      enabled: true,
      model: "chinh",
      fallbackModel: "du-phong",
    });
    expect(models).toEqual(["chinh", "du-phong"]);
    expect(o.shot.kind).toBe("image");
    expect(o.model).toBe("du-phong");
  });

  it("không có dự phòng: mọi lần gọi dùng model chính, model lỗi yêu cầu thì dừng ngay", async () => {
    const models: string[] = [];
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call: async (_k, req) => {
        models.push(req.model);
        throw httpError(404);
      },
      enabled: true,
      model: "chinh",
      fallbackModel: null,
    });
    expect(models).toEqual(["chinh"]);
    expect(o.shot.kind).toBe("none");
  });

  it("khóa bị từ chối (403) không bị thử lại với model dự phòng", async () => {
    const used: string[] = [];
    const call: DirectorModelCall = async (k, req) => {
      used.push(`${k.index}:${req.model}`);
      if (k.index === 1) throw httpError(403);
      return reply("bach-dang-1288");
    };
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(2),
      call,
      enabled: true,
      model: "chinh",
      fallbackModel: "du-phong",
    });
    expect(o.shot.kind).toBe("image");
    expect(used.filter((u) => u.startsWith("1:"))).toEqual(["1:chinh"]);
    expect(used).toContain("2:du-phong");
  });

  it("AI quá chậm: hết giờ thì bỏ, không chờ mãi", async () => {
    const t0 = Date.now();
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Kể trận Bạch Đằng 1288"),
      pool: pool(),
      call: (_k, req) => new Promise((_, reject) => req.signal.addEventListener("abort", () => reject(new Error("aborted")))),
      enabled: true,
      attemptTimeoutMs: 50,
      overallTimeoutMs: 700,
    });
    expect(o.shot.kind).toBe("none");
    expect(Date.now() - t0).toBeLessThan(1_500);
  });

  it("công tắc video tắt: gửi đúng prompt và lược đồ của Phase 3, không có đề bài video", async () => {
    let seen: { system: string; video: boolean } | null = null;
    const call: DirectorModelCall = async (_k, req) => {
      seen = { system: req.systemInstruction, video: req.video };
      return JSON.stringify({ reason: "x", topic: "bach-dang-1288", video: { need: true, query: "Bạch Đằng 1288", years: [], avoid: [] } });
    };
    const o = await decideShot({ characterId: "tran-hung-dao", messages: ask("Kể trận Bạch Đằng 1288"), pool: pool(), call, enabled: true });
    expect(seen).toEqual({ system: DIRECTOR_SYSTEM, video: false });
    expect(o.videoBrief).toBeUndefined();
    expect(Object.keys(responseSchema(["a"]).properties)).toEqual(["reason", "topic"]);
  });

  it("công tắc video bật: cùng MỘT lần gọi AI trả thêm đề bài tìm video", async () => {
    let calls = 0;
    let system = "";
    const call: DirectorModelCall = async (_k, req) => {
      calls++;
      system = req.systemInstruction;
      expect(req.video).toBe(true);
      return JSON.stringify({
        reason: "hỏi Hịch tướng sĩ, không có ảnh",
        topic: "none",
        video: { need: true, query: "Hịch tướng sĩ Trần Hưng Đạo", years: ["1285"], avoid: [] },
      });
    };
    const o = await decideShot({ characterId: "tran-hung-dao", messages: ask("Bài Hịch tướng sĩ ngài viết khi nào?"), pool: pool(), call, enabled: true, video: true });
    expect(calls).toBe(1);
    expect(system.startsWith(DIRECTOR_SYSTEM)).toBe(true);
    expect(system).toContain("CÔNG TẮC VIDEO ĐANG BẬT");
    expect(o.shot.kind).toBe("none");
    expect(o.videoBrief).toEqual({ query: "Hịch tướng sĩ Trần Hưng Đạo", years: ["1285"], avoid: [] });
    const line = formatDirectorLog("tran-hung-dao", ask("Bài Hịch tướng sĩ ngài viết khi nào?"), o);
    expect(line).toContain('video: tìm "Hịch tướng sĩ Trần Hưng Đạo" (1285)');
    expect(line).toContain("1 lần gọi");
  });

  it("công tắc video bật nhưng AI cho là không cần video, hoặc câu chào hỏi: không có đề bài", async () => {
    const call: DirectorModelCall = async () =>
      JSON.stringify({ reason: "hỏi đạo lý", topic: "none", video: { need: false, query: "", years: [], avoid: [] } });
    const o = await decideShot({ characterId: "quang-trung", messages: ask("Làm vua cần đức tính gì?"), pool: pool(), call, enabled: true, video: true });
    expect(o.videoBrief).toBeUndefined();
    expect(formatDirectorLog("quang-trung", ask("Làm vua cần đức tính gì?"), o)).toContain("video: không cần");
    const hi = await decideShot({ characterId: "quang-trung", messages: ask("Chào bệ hạ"), pool: pool(), call, enabled: true, video: true });
    expect(hi.source).toBe("prefilter");
    expect(hi.videoBrief).toBeUndefined();
  });

  it("đọc đề bài video từ JSON của AI", () => {
    const allowed = new Set(["bach-dang-938"]);
    const raw = JSON.stringify({ reason: "r", topic: "bach-dang-938", video: { need: true, query: "Ngô Quyền Bạch Đằng 938", years: ["938"], avoid: ["1288"] } });
    expect(parseDecision(raw, allowed, true)).toEqual({
      topicId: "bach-dang-938",
      reason: "r",
      videoBrief: { query: "Ngô Quyền Bạch Đằng 938", years: ["938"], avoid: ["1288"] },
    });
    expect(parseDecision(raw, allowed)).toEqual({ topicId: "bach-dang-938", reason: "r" });
  });

  it("log ghi nhân vật, lượt, quyết định, lý do; không ghi khóa", async () => {
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: ask("Ngài kể cho tôi nghe trận Bạch Đằng năm 1288 với đầy đủ chi tiết nhé"),
      pool: new KeyPool(["BI_MAT_123"]),
      call: async () => reply("bach-dang-1288", "hỏi thẳng trận 1288"),
      enabled: true,
    });
    const line = formatDirectorLog("tran-hung-dao", ask("Ngài kể cho tôi nghe trận Bạch Đằng năm 1288 với đầy đủ chi tiết nhé"), o);
    expect(line).toMatch(/^\[dao-dien\] tran-hung-dao · lượt 1 · ".{40}…" → ẢNH bach-dang-1288 \/ bd1288-coc-btls · lý do: hỏi thẳng trận 1288/);
    expect(line).not.toContain("BI_MAT_123");
  });
});
