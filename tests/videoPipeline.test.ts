import { describe, expect, it } from "vitest";
import type { VideoBrief } from "@/lib/videoProtocol";
import { KeyPool } from "@/lib/server/keyPool";
import { findVideoClip, formatVideoLog, type EmbedStatus } from "@/lib/server/video/pipeline";
import {
  callVideoModel,
  checkVerified,
  newCallStats,
  normalizeClip,
  parseCut,
  parseVerify,
  type VideoModelCall,
  type VideoModelRequest,
} from "@/lib/server/video/videoAi";
import { VideoCutCache, cacheKey } from "@/lib/server/video/videoCache";
import { VideoIndex, type IndexedVideo } from "@/lib/server/video/videoIndex";

const NOW = Date.now();
const vid = (id: string, title: string, description = "", extra: Partial<IndexedVideo> = {}): IndexedVideo => ({
  id,
  channelId: "UCx",
  channel: "HTV - Đài Hà Nội",
  title,
  description,
  publishedAt: "2025-01-01",
  durationSec: 900,
  embeddable: true,
  fetchedAt: new Date(NOW).toISOString(),
  ...extra,
});

const QT_DOC = vid("rUZ9NkpgDuM", "Hoàng đế Quang Trung – Vị anh hùng áo vải", "trận Ngọc Hồi Đống Đa đại phá quân Thanh năm 1789");
const QT_FEST = vid("GxXl4fYQB3I", "Lễ hội Gò Đống Đa", "kỷ niệm chiến thắng Ngọc Hồi Đống Đa", { durationSec: 300 });
const NQ_DOC = vid("Ft3d01NTK2M", "Ngô Quyền: Người đặt nền móng", "trận Bạch Đằng năm 938 quân Nam Hán");
const THD_DOC = vid("ugnUEfyLu3Y", "Trần Hưng Đạo - Anh hùng kiệt xuất", "chiến thắng Bạch Đằng năm 1288 quân Nguyên");
const SHORT = vid("aaaaaaaaaaa", "Ngọc Hồi Đống Đa #shorts", "", { durationSec: 40 });
const index = () => new VideoIndex([QT_DOC, QT_FEST, NQ_DOC, THD_DOC, SHORT], NOW);

const BRIEF_QT: VideoBrief = { query: "Quang Trung trận Ngọc Hồi Đống Đa", years: ["1789"], avoid: [] };
const BRIEF_938: VideoBrief = { query: "Ngô Quyền trận Bạch Đằng 938", years: ["938"], avoid: ["1288", "quân Nguyên"] };

const cutJson = (start: string, end: string, found = true) => JSON.stringify({ reason: "đúng chủ đề", found, start, end });
const verJson = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    heard: "Sáng mùng 5 Tết Kỷ Dậu quân Tây Sơn đánh đồn Ngọc Hồi, Đống Đa",
    seen: "Cảnh phim dựng lại voi chiến, quân xung trận",
    years: ["1789"],
    askedAbout: "trận Ngọc Hồi – Đống Đa",
    mainSubject: "trận Ngọc Hồi – Đống Đa",
    sameFocus: true,
    samePeriod: true,
    matches: true,
    nature: "dung-lai",
    caption: "Cảnh dựng lại trận Ngọc Hồi – Đống Đa Tết Kỷ Dậu 1789.",
    ...over,
  });

/** AI giả: trả lời theo thứ tự cho trước, ghi lại các yêu cầu. */
function fakeCall(replies: (string | Error)[]) {
  const reqs: VideoModelRequest[] = [];
  const call: VideoModelCall = async (_k, req) => {
    reqs.push(req);
    const r = replies.shift();
    if (r === undefined) throw new Error("hết câu trả lời giả");
    if (r instanceof Error) throw r;
    return { text: r, promptTokens: req.clip ? 3000 : 50000 };
  };
  return { call, reqs };
}

const base = (over: Partial<Parameters<typeof findVideoClip>[0]> = {}) => ({
  characterId: "quang-trung",
  question: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.",
  brief: BRIEF_QT,
  index: index(),
  cache: new VideoCutCache(null),
  pool: new KeyPool(["k1", "k2", "k3"]),
  model: "video-test",
  embedCheck: async (): Promise<EmbedStatus> => "ok",
  enabled: true,
  ...over,
});

describe("chỉ mục video", () => {
  it("xếp video đúng chủ đề lên đầu, bỏ video quá ngắn", () => {
    const ids = index().search(BRIEF_QT).map((c) => c.video.id);
    expect(ids[0]).toBe("rUZ9NkpgDuM");
    expect(ids).not.toContain("aaaaaaaaaaa");
    expect(ids).not.toContain("Ft3d01NTK2M");
  });
  it("từ khóa cần tránh hạ điểm mạnh (938 không lấy phim về trận 1288)", () => {
    const ids = index().search(BRIEF_938).map((c) => c.video.id);
    expect(ids[0]).toBe("Ft3d01NTK2M");
    expect(ids).not.toContain("ugnUEfyLu3Y");
  });
  it("không nhận video chỉ khớp từ đơn sau khi bỏ dấu ('trận'/'Trần', 'đánh'/'danh')", () => {
    const leThaiTo = vid("EM0LQEQiHZQ", "Lê Thái Tổ: Từ khởi nghĩa Lam Sơn đến vị vua anh minh | Danh nhân Thăng Long");
    const ids = new VideoIndex([THD_DOC, leThaiTo], NOW)
      .search({ query: "trận Rạch Gầm Xoài Mút quân Tây Sơn đánh quân Xiêm", years: ["1785"], avoid: [] })
      .map((c) => c.video.id);
    expect(ids).toEqual([]);
  });

  it("tìm được phim tiểu sử ghi tên gọi khác của nhân vật (Nguyễn Huệ = Quang Trung)", () => {
    const qtBio = vid("rUZ9NkpgDuM", "Hoàng đế Quang Trung – Vị anh hùng áo vải của dân tộc");
    const ids = new VideoIndex([qtBio, THD_DOC], NOW)
      .search({ query: "Nguyễn Huệ trận Rạch Gầm Xoài Mút", years: ["1785"], avoid: [] })
      .map((c) => c.video.id);
    expect(ids).toEqual(["rUZ9NkpgDuM"]);
  });

  it("tìm được phim ghi tên gọi khác của nơi chốn (Vạn Kiếp = Kiếp Bạc)", () => {
    const qpvn = vid("t5geDqMMDl4", "Côn Sơn - Kiếp Bạc | Giải Mã Sức Mạnh Đất Thiêng Hộ Quốc");
    const ids = new VideoIndex([qpvn, NQ_DOC], NOW)
      .search({ query: "Vạn Kiếp nơi ở cuối đời", years: [], avoid: [] })
      .map((c) => c.video.id);
    expect(ids).toEqual(["t5geDqMMDl4"]);
  });

  it("mục lấy về quá 30 ngày bị bỏ qua (điều khoản YouTube API)", () => {
    const old = vid("bbbbbbbbbbb", "Lễ hội Gò Đống Đa xưa", "Ngọc Hồi Đống Đa", { fetchedAt: new Date(NOW - 31 * 86_400_000).toISOString() });
    expect(new VideoIndex([old], NOW).size).toBe(0);
  });
});

describe("đọc kết quả AI", () => {
  it("đọc mốc cắt mm:ss, found=false, JSON hỏng", () => {
    expect(parseCut(cutJson("09:52", "10:43"))).toEqual({ found: true, start: 592, end: 643, reason: "đúng chủ đề" });
    expect(parseCut(cutJson("", "", false))?.found).toBe(false);
    expect(parseCut(cutJson("10:43", "09:52"))).toBeNull();
    expect(parseCut("{")).toBeNull();
  });
  it("đưa đoạn cắt về 15–90 giây", () => {
    expect(normalizeClip(100, 300, 900)).toEqual({ start: 100, end: 190 });
    expect(normalizeClip(100, 107, 900)).toEqual({ start: 100, end: 115 });
    expect(normalizeClip(890, 895, 900)).toEqual({ start: 885, end: 900 });
    expect(normalizeClip(950, 990, 900)).toBeNull();
  });
  it("luật cứng sau kiểm định: không khớp, nhắc điều cần tránh, nhắc năm đời sau đều bị loại", () => {
    const v = parseVerify(verJson())!;
    expect(checkVerified(v, BRIEF_QT, 1791).ok).toBe(true);
    expect(checkVerified({ ...v, matches: false }, BRIEF_QT, 1791).ok).toBe(false);
    const trap = parseVerify(verJson({ heard: "Nếu trận năm 938 mở đầu thì trận Bạch Đằng 1288 quân Nguyên đại bại", years: ["938", "1288"] }))!;
    expect(checkVerified(trap, BRIEF_938, 939).ok).toBe(false);
    const late = parseVerify(verJson({ heard: "Năm 1442 ông bị khép tội", years: ["1442"] }))!;
    expect(checkVerified(late, { query: "Nguyễn Trãi Côn Sơn", years: [], avoid: [] }, 1439).reason).toMatch(/1442/);
    const modern = parseVerify(verJson({ years: ["1789", "2025"] }))!;
    expect(checkVerified(modern, BRIEF_QT, 1791).ok).toBe(true);
  });
});

describe("gọi model xem video", () => {
  const req = { videoId: "rUZ9NkpgDuM", fps: 0.5, prompt: "p", schema: {} };
  it("lần 1 lỗi quá tải thì lần 2 dùng model dự phòng; khóa bị từ chối không dùng lại", async () => {
    const used: string[] = [];
    const call: VideoModelCall = async (k, r) => {
      used.push(`${k.index}:${r.model}`);
      if (k.index === 1) throw Object.assign(new Error("403"), { status: 403 });
      if (r.model === "chinh") throw Object.assign(new Error("503"), { status: 503 });
      return { text: "ok", promptTokens: 1 };
    };
    const stats = newCallStats();
    const text = await callVideoModel(req, { call, model: "chinh", fallbackModel: "du-phong", pool: new KeyPool(["a", "b", "c"]), timeoutMs: 1_000, stats });
    expect(text).toBe("ok");
    expect(used).toEqual(["1:chinh", "2:chinh", "3:du-phong"]);
    expect(stats.deadKeys.has(1)).toBe(true);
  });
});

describe("tìm và cắt video", () => {
  it("cắt rồi kiểm định đạt: trả đoạn video với nhãn, chú thích của bước kiểm định; 2 lần gọi AI", async () => {
    const { call, reqs } = fakeCall([cutJson("09:52", "10:43"), verJson()]);
    const o = await findVideoClip(base({ call }));
    expect(o.clip).toMatchObject({ kind: "video", videoId: "rUZ9NkpgDuM", start: 592, end: 643, nature: "dung-lai", channel: "HTV - Đài Hà Nội", embeddable: true });
    expect(o.clip?.caption).toContain("Ngọc Hồi");
    expect(o.aiCalls).toBe(2);
    expect(reqs[0].clip).toBeUndefined(); // lần cắt xem cả video
    expect(reqs[1].clip).toEqual({ start: 592, end: 643 }); // lần kiểm định chỉ xem đoạn đã cắt
  });

  it("hỏi lại cùng đề bài: lấy từ bộ nhớ đệm, không gọi AI", async () => {
    const cache = new VideoCutCache(null);
    await findVideoClip(base({ cache, call: fakeCall([cutJson("09:52", "10:43"), verJson()]).call }));
    const { call, reqs } = fakeCall([]);
    const o = await findVideoClip(base({ cache, call }));
    expect(o.source).toBe("cache");
    expect(o.clip?.videoId).toBe("rUZ9NkpgDuM");
    expect(reqs.length).toBe(0);
  });

  it("video đầu không có đoạn hợp: thử video kế", async () => {
    const { call } = fakeCall([cutJson("", "", false), cutJson("00:30", "01:20"), verJson({ nature: "tu-lieu" })]);
    const o = await findVideoClip(base({ call }));
    expect(o.clip?.videoId).toBe("GxXl4fYQB3I");
    expect(o.tried).toEqual(["rUZ9NkpgDuM", "GxXl4fYQB3I"]);
    expect(o.aiCalls).toBe(3);
  });

  it("kiểm định không khớp ở mọi video: không có video, ghi 'không tìm được' vào bộ nhớ đệm", async () => {
    const cache = new VideoCutCache(null);
    const { call } = fakeCall([cutJson("05:00", "05:40"), verJson({ matches: false }), cutJson("00:10", "00:50"), verJson({ matches: false })]);
    const o = await findVideoClip(base({ call, cache }));
    expect(o.clip).toBeNull();
    expect(o.aiCalls).toBe(4);
    expect(cache.get(cacheKey("quang-trung", BRIEF_QT))?.clip).toBeNull();
  });

  it("ca bẫy thời kỳ: lời bình nhắc trận 1288 khi hỏi trận 938 thì bị loại", async () => {
    const trap = verJson({ heard: "Nếu trận năm 938 mở đầu thì trận Bạch Đằng 1288 quân Nguyên đại bại", years: ["938", "1288"], mainSubject: "trận Bạch Đằng" });
    const { call } = fakeCall([cutJson("05:04", "05:11"), trap]);
    const o = await findVideoClip(base({ characterId: "ngo-quyen", brief: BRIEF_938, call, maxCandidates: 1 }));
    expect(o.clip).toBeNull();
    expect(o.reason).toMatch(/1288|quân Nguyên/);
  });

  it("video đã gỡ: bỏ qua, không tốn lần gọi AI; video chặn nhúng: vẫn trả đoạn, đánh dấu không cho nhúng", async () => {
    const { call } = fakeCall([cutJson("00:30", "01:20"), verJson()]);
    const status: Record<string, EmbedStatus> = { rUZ9NkpgDuM: "gone", GxXl4fYQB3I: "blocked" };
    const o = await findVideoClip(base({ call, embedCheck: async (id) => status[id] ?? "ok" }));
    expect(o.clip?.videoId).toBe("GxXl4fYQB3I");
    expect(o.clip?.embeddable).toBe(false);
    expect(o.aiCalls).toBe(2);
  });

  it("AI lỗi hạ tầng: không có video, không ghi vào bộ nhớ đệm (lần sau thử lại)", async () => {
    const cache = new VideoCutCache(null);
    const err = Object.assign(new Error("HTTP 503"), { status: 503 });
    const { call } = fakeCall([err, err, err, err, err, err]);
    const o = await findVideoClip(base({ call, cache }));
    expect(o.clip).toBeNull();
    expect(o.source).toBe("error");
    expect(cache.get(cacheKey("quang-trung", BRIEF_QT))).toBeUndefined();
  });

  it("chưa có chỉ mục hoặc phần video bị tắt: không gọi AI", async () => {
    const { call, reqs } = fakeCall([]);
    expect((await findVideoClip(base({ call, index: null }))).source).toBe("no-index");
    expect((await findVideoClip(base({ call, enabled: false }))).source).toBe("disabled");
    expect(reqs.length).toBe(0);
  });

  it("lệch trọng tâm: AI kiểm định báo sameFocus=false thì loại (hỏi Vạn Kiếp ra trận Bạch Đằng)", async () => {
    const brief: VideoBrief = { query: "Trần Hưng Đạo Vạn Kiếp nơi đóng quân", years: [], avoid: [] };
    const off = verJson({ askedAbout: "Vạn Kiếp", mainSubject: "Trận Bạch Đằng năm 1288", sameFocus: false, heard: "Năm 1288 quân ta phá thủy quân Nguyên trên sông Bạch Đằng" });
    const { call } = fakeCall([cutJson("05:30", "06:36"), off]);
    const o = await findVideoClip(base({ characterId: "tran-hung-dao", brief, call, maxCandidates: 1, index: new VideoIndex([THD_DOC], NOW) }));
    expect(o.clip).toBeNull();
    expect(o.reason).toMatch(/lệch trọng tâm/);
  });

  it("lệch trọng tâm theo luật cứng: AI nói khớp nhưng đoạn không nhắc Vạn Kiếp / Kiếp Bạc thì vẫn loại", async () => {
    const brief: VideoBrief = { query: "Trần Hưng Đạo Vạn Kiếp nơi đóng quân", years: [], avoid: [] };
    const v = parseVerify(verJson({ askedAbout: "Vạn Kiếp", mainSubject: "Trận Bạch Đằng năm 1288", heard: "Quân Trần phá thủy quân Nguyên", caption: "Cảnh hoạt hình trận Bạch Đằng năm 1288." }))!;
    const focus = [["van kiep", "kiep bac"]];
    expect(checkVerified(v, brief, 1300, focus).reason).toMatch(/không nhắc/);
    const near = parseVerify(verJson({ heard: "Đền Kiếp Bạc thờ Hưng Đạo Vương", mainSubject: "Đền Kiếp Bạc", years: [] }))!;
    expect(checkVerified(near, brief, 1300, focus).ok).toBe(true);
  });

  it("chú thích AI mất dấu: thay bằng chủ đề chính đủ dấu; không sửa được thì bỏ video", async () => {
    const noMarks = { caption: "Doan phim hoat hinh ve Nguyen Trai viet Binh Ngô dai cao." };
    const { call } = fakeCall([cutJson("09:52", "10:43"), verJson({ ...noMarks, mainSubject: "Trận Ngọc Hồi – Đống Đa năm 1789" })]);
    const o = await findVideoClip(base({ call }));
    expect(o.clip?.caption).toBe("Trận Ngọc Hồi – Đống Đa năm 1789.");
    expect(o.reason).toMatch(/mất dấu, đã thay/);
    const bad = fakeCall([cutJson("09:52", "10:43"), verJson({ ...noMarks, mainSubject: "Tran Ngoc Hoi Dong Da" })]);
    const o2 = await findVideoClip(base({ call: bad.call, maxCandidates: 1 }));
    expect(o2.clip).toBeNull();
    expect(o2.reason).toMatch(/mất dấu, không sửa được/);
  });

  it("cùng địa điểm nhưng kể chuyện thời kỳ khác: samePeriod=false thì loại (QA Bug #2)", async () => {
    const v = parseVerify(verJson({ samePeriod: false, mainSubject: "Cổ Loa thời An Dương Vương" }))!;
    expect(checkVerified(v, BRIEF_QT, 1791).reason).toMatch(/khác thời kỳ/);
  });

  it("đếm riêng lần thử lại do khóa lỗi trong log", async () => {
    const err = Object.assign(new Error("HTTP 503"), { status: 503 });
    const { call } = fakeCall([err, cutJson("09:52", "10:43"), verJson()]);
    const o = await findVideoClip(base({ call }));
    expect(o.aiCalls).toBe(3);
    expect(o.retries).toBe(1);
    expect(formatVideoLog("quang-trung", "q", BRIEF_QT, o)).toContain("2 lần gọi AI + 1 lần thử lại do khóa hoặc model lỗi");
  });

  it("log ghi nhân vật, đề bài, kết quả, số lần gọi AI; không ghi khóa", async () => {
    const { call } = fakeCall([cutJson("09:52", "10:43"), verJson()]);
    const o = await findVideoClip(base({ call, pool: new KeyPool(["BI_MAT_123"]) }));
    const line = formatVideoLog("quang-trung", "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa.", BRIEF_QT, o);
    expect(line).toMatch(/^\[video\] quang-trung · ".+" · tìm "Quang Trung trận Ngọc Hồi Đống Đa" → VIDEO rUZ9NkpgDuM 09:52–10:43 \(dung-lai\)/);
    expect(line).toContain("2 lần gọi AI");
    expect(line).not.toContain("BI_MAT_123");
  });
});

describe("xếp hạng khi đề bài có cụm chung chung", () => {
  it("cụm 'di tích' không kéo phim khác chủ đề lên trên phim đúng nơi chốn", () => {
    const coLoa = vid("ejDaEEtGedI", "Dấu ấn lịch sử và văn hóa di tích thành Cổ Loa | Phóng sự");
    const conSon = vid("t5geDqMMDl4", "Côn Sơn - Kiếp Bạc | Giải Mã Sức Mạnh Đất Thiêng Hộ Quốc");
    const ids = new VideoIndex([coLoa, conSon], NOW)
      .search({ query: "Nguyen Trai khu di tich Con Son", years: [], avoid: [] })
      .map((c) => c.video.id);
    expect(ids).toEqual(["t5geDqMMDl4"]);
  });
});
