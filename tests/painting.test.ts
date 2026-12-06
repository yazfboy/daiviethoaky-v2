import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadHistory, saveHistory, type StoredMessage } from "@/lib/client/chatStorage";
import { isValidPaintingId, PAINTING_LABEL, paintingUrl, sanitizePaintingRef } from "@/lib/media/painting";
import { normalizeSubjectKey, paintingTimeoutMs, sanitizePaintingBrief } from "@/lib/paintingProtocol";
import { decideShot, DIRECTOR_PAINTING_RULES, formatDirectorLog, parseDecision, responseSchema, type DirectorModelCall } from "@/lib/server/director";
import { KeyPool } from "@/lib/server/keyPool";
import { signPaintingBrief, verifyPaintingBrief } from "@/lib/server/painting/briefSign";
import { buildPaintingPrompt, sanitizeSceneForFlux } from "@/lib/server/painting/eraStyle";
import {
  checkPaintingVerification,
  parseCloudflareAccounts,
  parsePaintingVerification,
  type PaintingDrawCall,
  type PaintingVerifyCall,
} from "@/lib/server/painting/paintingAi";
import { PAINTING_POSITIVE_TTL_MS, paintingCacheKey, PaintingStore } from "@/lib/server/painting/paintingStore";
import { formatPaintingLog, generatePainting } from "@/lib/server/painting/pipeline";

const tempDirs: string[] = [];
function makeTempDir(): string {
  const d = mkdtempSync(path.join(os.tmpdir(), "dvhk-painting-test-"));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const SAMPLE_BRIEF = {
  subjectKey: "hich-tuong-si",
  scene: "Wide atmospheric view of a 13th-century Tran dynasty wooden command pavilion overlooking a misty northern river at dawn.",
  caption: "Quân doanh nhà Trần bên bến sông mờ sương lúc bình minh, trên án gỗ đặt cuộn giấy dó và đèn dầu.",
};

const FAKE_JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(1024, 0x42)]);

const PASS_VERIFY_JSON = JSON.stringify({
  matchesScene: true,
  samePeriod: true,
  hasTextOrSeal: false,
  hasModernObject: false,
  hasGore: false,
  hasCloseupPortrait: false,
  wrongDynastyOrForeign: false,
  note: "Tranh cổ phong đúng cảnh thời Trần.",
});

const REJECT_TEXT_JSON = JSON.stringify({
  matchesScene: true,
  samePeriod: true,
  hasTextOrSeal: true,
  hasModernObject: false,
  hasGore: false,
  hasCloseupPortrait: false,
  wrongDynastyOrForeign: false,
  note: "Có con dấu đỏ ở góc dưới.",
});

describe("giao thức và kiểm dữ liệu tranh AI", () => {
  it("kiểm định mã tranh và đường dẫn phục vụ từ server app", () => {
    expect(isValidPaintingId("0123456789abcdef01234567")).toBe(true);
    expect(isValidPaintingId("../etc/passwd")).toBe(false);
    expect(isValidPaintingId("abc")).toBe(false);
    expect(isValidPaintingId("ABCDEF0123456789")).toBe(false);
    expect(paintingUrl("0123456789abcdef")).toBe("/api/paintings/0123456789abcdef");
    expect(PAINTING_LABEL).toBe("Tranh minh họa do AI vẽ — không phải tư liệu lịch sử");
  });

  it("làm sạch tham chiếu tranh và đề bài vẽ, loại chú thích mất dấu", () => {
    expect(sanitizePaintingRef({ kind: "painting", id: "0123456789abcdef", caption: "Cảnh quân doanh nhà Trần." })).toEqual({
      kind: "painting",
      id: "0123456789abcdef",
      caption: "Cảnh quân doanh nhà Trần.",
    });
    expect(sanitizePaintingRef({ kind: "painting", id: "0123456789abcdef", caption: "Canh quan doanh nha Tran ben song" })).toBeNull();
    expect(sanitizePaintingRef({ kind: "painting", id: "../hack", caption: "Cảnh đẹp thời Trần." })).toBeNull();

    expect(normalizeSubjectKey("Hịch Tướng Sĩ (1285)!")).toBe("hich-tuong-si-1285");
    expect(sanitizePaintingBrief(SAMPLE_BRIEF)).toEqual(SAMPLE_BRIEF);
    expect(sanitizePaintingBrief({ ...SAMPLE_BRIEF, caption: "Quan doanh nha Tran ben song mo suong" })).toBeNull();
    expect(paintingTimeoutMs(20_000)).toBe(19_000);
    expect(paintingTimeoutMs(1_000)).toBe(4_000);
    expect(paintingTimeoutMs(99_000)).toBe(27_000);
  });

  it("ký và xác thực HMAC đề bài vẽ", () => {
    const sig = signPaintingBrief("tran-hung-dao", "Kể về Hịch tướng sĩ", SAMPLE_BRIEF);
    expect(verifyPaintingBrief("tran-hung-dao", "Kể về Hịch tướng sĩ", SAMPLE_BRIEF, sig)).toBe(true);
    expect(verifyPaintingBrief("ngo-quyen", "Kể về Hịch tướng sĩ", SAMPLE_BRIEF, sig)).toBe(false);
    expect(verifyPaintingBrief("tran-hung-dao", "Câu hỏi khác", SAMPLE_BRIEF, sig)).toBe(false);
    expect(verifyPaintingBrief("tran-hung-dao", "Kể về Hịch tướng sĩ", { ...SAMPLE_BRIEF, scene: "hacked prompt" }, sig)).toBe(false);
    expect(verifyPaintingBrief("tran-hung-dao", "Kể về Hịch tướng sĩ", SAMPLE_BRIEF, "bad-sig")).toBe(false);
  });

  it("làm sạch prompt FLUX khỏi từ phủ định gây hiện chữ/con dấu", () => {
    const cleaned = sanitizeSceneForFlux("A misty river pavilion, no text, no red seal stamps, no Chinese characters, calm dawn.");
    expect(cleaned.toLowerCase()).not.toContain("seal");
    expect(cleaned.toLowerCase()).not.toContain("chinese characters");
    expect(cleaned.toLowerCase()).not.toContain("no text");
    const full = buildPaintingPrompt("tran-hung-dao", "A misty wooden pavilion by the river.");
    expect(full).toContain("Tran dynasty");
    expect(full).toContain("watercolor and gouache");
    expect(parseCloudflareAccounts("acc1, acc2", "tok1, tok2")).toEqual([
      { index: 1, accountId: "acc1", apiToken: "tok1" },
      { index: 2, accountId: "acc2", apiToken: "tok2" },
    ]);
  });
});

describe("lưu trữ đĩa, bộ nhớ đệm và dọn LRU (PaintingStore)", () => {
  it("lưu đĩa, đọc lại sau khi khởi tạo store mới và chặn path traversal", () => {
    const dir = makeTempDir();
    const store1 = new PaintingStore(dir);
    const key = paintingCacheKey("tran-hung-dao", SAMPLE_BRIEF);
    const saved = store1.putPainting(key, SAMPLE_BRIEF.caption, FAKE_JPG, "image/jpeg", "đạt");

    expect(isValidPaintingId(saved.id)).toBe(true);
    expect(store1.readImage(saved.id)?.bytes.equals(FAKE_JPG)).toBe(true);
    expect(store1.readImage("../index.json")).toBeNull();

    // Nạp lại từ đĩa ở phiên mới (tải lại trang / khởi động lại server)
    const store2 = new PaintingStore(dir);
    expect(store2.get(key)?.painting).toEqual(saved);
    expect(store2.readImage(saved.id)?.mime).toBe("image/jpeg");
  });

  it("dọn LRU khi vượt giới hạn dung lượng hoặc số file và hết hạn TTL", () => {
    const dir = makeTempDir();
    let now = 1_000_000;
    const store = new PaintingStore(dir, () => now, { maxBytes: 2500, maxFiles: 2 });

    const p1 = store.putPainting("tran-hung-dao|subject:a", "Chú thích tranh thứ nhất.", Buffer.alloc(1000, 1), "image/jpeg", "ok");
    now += 10;
    const p2 = store.putPainting("tran-hung-dao|subject:b", "Chú thích tranh thứ hai.", Buffer.alloc(1000, 2), "image/jpeg", "ok");
    now += 10;
    // Truy cập p1 để p2 trở thành cũ nhất theo LRU
    expect(store.get("tran-hung-dao|subject:a")?.painting?.id).toBe(p1.id);
    now += 10;
    const p3 = store.putPainting("tran-hung-dao|subject:c", "Chú thích tranh thứ ba.", Buffer.alloc(1000, 3), "image/jpeg", "ok");

    expect(store.fileCount).toBe(2);
    expect(store.readImage(p2.id)).toBeNull();
    expect(store.readImage(p1.id)).not.toBeNull();
    expect(store.readImage(p3.id)).not.toBeNull();

    // Quá TTL 30 ngày → tự loại
    now += PAINTING_POSITIVE_TTL_MS + 1;
    expect(store.get("tran-hung-dao|subject:a")).toBeUndefined();
    expect(store.readImage(p1.id)).toBeNull();
  });
});

describe("chuỗi vẽ tranh (generatePainting)", () => {
  it("vẽ mới tốn tối đa 2 lần gọi AI (1 vẽ + 1 kiểm), hỏi lại cùng chủ đề dùng lại đệm (0 lần gọi)", async () => {
    const dir = makeTempDir();
    const store = new PaintingStore(dir);
    let drawCalls = 0;
    let verifyCalls = 0;
    const drawCall: PaintingDrawCall = async () => {
      drawCalls++;
      return { bytes: FAKE_JPG, mime: "image/jpeg" };
    };
    const verifyCall: PaintingVerifyCall = async () => {
      verifyCalls++;
      return PASS_VERIFY_JSON;
    };
    const pool = new KeyPool(["k1", "k2"]);

    const first = await generatePainting({
      characterId: "tran-hung-dao",
      question: "Ngài kể về Hịch tướng sĩ đi.",
      brief: SAMPLE_BRIEF,
      enabled: true,
      store,
      drawCall,
      verifyCall,
      verifyPool: pool,
    });
    expect(first.painting).not.toBeNull();
    expect(first.source).toBe("generated");
    expect(first.totalAiCalls).toBe(2);
    expect(drawCalls).toBe(1);
    expect(verifyCalls).toBe(1);
    expect(formatPaintingLog("tran-hung-dao", SAMPLE_BRIEF, first)).toContain("VẼ ĐẠT");
    expect(formatPaintingLog("tran-hung-dao", SAMPLE_BRIEF, first)).toContain("2 lần gọi AI");

    // Hỏi lại cùng chủ đề (khác câu hỏi) → dùng lại tranh cũ, 0 lần gọi AI (AC6)
    const second = await generatePainting({
      characterId: "tran-hung-dao",
      question: "Hịch tướng sĩ viết trong hoàn cảnh nào?",
      brief: SAMPLE_BRIEF,
      enabled: true,
      store,
      drawCall,
      verifyCall,
      verifyPool: pool,
    });
    expect(second.painting).toEqual(first.painting);
    expect(second.source).toBe("cache");
    expect(second.totalAiCalls).toBe(0);
    expect(drawCalls).toBe(1);
    expect(verifyCalls).toBe(1);
    expect(formatPaintingLog("tran-hung-dao", SAMPLE_BRIEF, second)).toContain("DÙNG LẠI TỪ BỘ NHỚ ĐỆM");
  });

  it("tắt bằng biến môi trường: không gọi AI, trả null", async () => {
    let called = false;
    const o = await generatePainting({
      characterId: "tran-hung-dao",
      question: "Hịch tướng sĩ",
      brief: SAMPLE_BRIEF,
      enabled: false,
      store: new PaintingStore(null),
      drawCall: async () => {
        called = true;
        return { bytes: FAKE_JPG, mime: "image/jpeg" };
      },
    });
    expect(o.painting).toBeNull();
    expect(o.source).toBe("disabled");
    expect(o.totalAiCalls).toBe(0);
    expect(called).toBe(false);
  });

  it("lỗi dịch vụ vẽ hoặc trượt kiểm tranh: trả null, không ném lỗi (AC5), tối đa 2 lần gọi AI (AC8)", async () => {
    const dir = makeTempDir();
    const store = new PaintingStore(dir);
    const pool = new KeyPool(["k1"]);

    // Lỗi dịch vụ vẽ (hết hạn mức / chặn an toàn)
    const errOut = await generatePainting({
      characterId: "tran-hung-dao",
      question: "Hịch tướng sĩ",
      brief: SAMPLE_BRIEF,
      enabled: true,
      store,
      drawCall: async () => {
        throw new Error("CF_HTTP_429");
      },
      verifyPool: pool,
    });
    expect(errOut.painting).toBeNull();
    expect(errOut.source).toBe("error");
    expect(errOut.totalAiCalls).toBe(1);

    // Trượt kiểm định (có chữ/con dấu) → trả null, không vẽ lại
    const rejOut = await generatePainting({
      characterId: "tran-hung-dao",
      question: "Hịch tướng sĩ",
      brief: SAMPLE_BRIEF,
      enabled: true,
      store,
      drawCall: async () => ({ bytes: FAKE_JPG, mime: "image/jpeg" }),
      verifyCall: async () => REJECT_TEXT_JSON,
      verifyPool: pool,
    });
    expect(rejOut.painting).toBeNull();
    expect(rejOut.source).toBe("rejected");
    expect(rejOut.totalAiCalls).toBe(2);
    expect(rejOut.reason).toContain("có chữ viết hoặc con dấu");
  });

  it("parsePaintingVerification và checkPaintingVerification bắt đủ 5 lỗi AC3", () => {
    const v = parsePaintingVerification(PASS_VERIFY_JSON)!;
    expect(checkPaintingVerification(v).ok).toBe(true);
    expect(checkPaintingVerification({ ...v, hasTextOrSeal: true }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, hasModernObject: true }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, hasGore: true }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, hasCloseupPortrait: true }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, wrongDynastyOrForeign: true }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, samePeriod: false }).ok).toBe(false);
    expect(checkPaintingVerification({ ...v, matchesScene: false }).ok).toBe(false);
  });
});

describe("AI Đạo diễn với phần vẽ tranh AI dự phòng", () => {
  it("không bao giờ trả đề bài vẽ khi kho ĐÃ có chủ đề ảnh (kể cả khi AI tự điền painting.need=true)", async () => {
    const allowed = new Set(["bach-dang-1288"]);
    const raw = JSON.stringify({
      reason: "hỏi trận Bạch Đằng 1288",
      topic: "bach-dang-1288",
      painting: { need: true, ...SAMPLE_BRIEF },
    });
    const parsed = parseDecision(raw, allowed, { painting: true });
    expect(parsed?.topicId).toBe("bach-dang-1288");
    expect(parsed?.paintingBrief).toBeUndefined();

    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: [{ role: "user", text: "Ngài kể trận Bạch Đằng 1288" }],
      shown: ["bd1288-coc-btls", "bd1288-coc-btlsqs", "bd1288-so-do"],
      pool: new KeyPool(["k1"]),
      call: async () => raw,
      enabled: true,
      painting: true,
    });
    expect(o.topicId).toBe("bach-dang-1288");
    expect(o.paintingBrief).toBeUndefined();
  });

  it("kho không có ảnh + painting=true: trả đề bài vẽ trong CÙNG 1 lượt gọi AI và ghi log", async () => {
    let calls = 0;
    const call: DirectorModelCall = async (_k, req) => {
      calls++;
      expect(req.painting).toBe(true);
      expect(req.systemInstruction).toContain(DIRECTOR_PAINTING_RULES.slice(0, 25));
      return JSON.stringify({
        reason: "hỏi Hịch tướng sĩ, kho chưa có ảnh",
        topic: "none",
        painting: { need: true, ...SAMPLE_BRIEF },
      });
    };
    expect(Object.keys(responseSchema(["a"], { painting: true }).properties)).toEqual(["reason", "topic", "painting"]);
    const o = await decideShot({
      characterId: "tran-hung-dao",
      messages: [{ role: "user", text: "Ngài viết Hịch tướng sĩ khi nào?" }],
      pool: new KeyPool(["k1"]),
      call,
      enabled: true,
      painting: true,
    });
    expect(calls).toBe(1);
    expect(o.shot.kind).toBe("none");
    expect(o.paintingBrief).toEqual(SAMPLE_BRIEF);
    const log = formatDirectorLog("tran-hung-dao", [{ role: "user", text: "Ngài viết Hịch tướng sĩ khi nào?" }], o);
    expect(log).toContain('tranh: vẽ "hich-tuong-si"');
    expect(log).toContain("1 lần gọi");
  });
});

describe("lưu lịch sử 20 lượt có tranh trong localStorage (AC9 + AC-Reg)", () => {
  it("lưu gọn 20 lượt có tranh cùng ảnh và video cũ mà không tràn dung lượng", () => {
    const mem = new Map<string, string>();
    const prevWindow = (globalThis as unknown as { window?: unknown }).window;
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => mem.set(k, v),
        removeItem: (k: string) => mem.delete(k),
      },
    };
    try {
      const msgs: StoredMessage[] = [
        { id: "m-img", role: "model", text: "Trận Bạch Đằng.", media: [{ kind: "image", id: "bd1288-coc-btls" }] },
      ];
      for (let i = 0; i < 20; i++) {
        const id = `${i.toString(16).padStart(2, "0")}abcdef0123456789`;
        msgs.push({ id: `u-${i}`, role: "user", text: `Hỏi chủ đề thứ ${i + 1}` });
        msgs.push({
          id: `a-${i}`,
          role: "model",
          text: `Lời đáp cho chủ đề thứ ${i + 1}.`,
          media: [{ kind: "painting", id, caption: `Cảnh minh họa lịch sử số ${i + 1}.` }],
        });
      }
      saveHistory("tran-hung-dao", msgs);
      const rawSize = mem.get("dvhk:chat:v1:tran-hung-dao")?.length ?? 0;
      expect(rawSize).toBeLessThan(15_000); // chỉ vài KB, không chứa base64 ảnh

      const loaded = loadHistory("tran-hung-dao");
      expect(loaded).toHaveLength(msgs.length);
      expect(loaded[0].media).toEqual([{ kind: "image", id: "bd1288-coc-btls" }]);
      expect(loaded[loaded.length - 1].media?.[0]).toMatchObject({ kind: "painting" });
    } finally {
      (globalThis as unknown as { window?: unknown }).window = prevWindow;
    }
  });
});
