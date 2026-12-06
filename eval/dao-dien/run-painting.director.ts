import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getCharacter } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";
import { decideShot, getDirectorModel, type DirectorOutcome } from "@/lib/server/director";
import { ERA_PROFILES } from "@/lib/server/painting/eraStyle";
import {
  checkPaintingVerification,
  geminiPaintingVerifyCall,
  getPaintingModel,
  getPaintingVerifyKeyPool,
  getPaintingVerifyModel,
  parsePaintingVerification,
  type PaintingVerification,
} from "@/lib/server/painting/paintingAi";
import { PaintingStore } from "@/lib/server/painting/paintingStore";
import { generatePainting, type PaintingOutcome } from "@/lib/server/painting/pipeline";
import { PAINTING_CASES, type PaintingCase } from "./painting-cases";
import { saBanBattleFor } from "./saBanExpect";

// Bộ kiểm thử tranh AI dự phòng (Phase 5, AC3): chạy cùng `npm run eval:director` → `eval/dao-dien/ket-qua-tranh.md`
// Chạy đường đi thật: decideShot (painting: true) → generatePainting (Cloudflare FLUX + Gemini kiểm tranh)
// → giám khảo Vision ĐỘC LẬP đối chiếu từng tranh với mô tả đúng (truth) trong painting-cases.ts và 5 lỗi cấm của AC3.
// Lọc: DIRECTOR_EVAL_ONLY=tran-hung-dao · DIRECTOR_EVAL_CASES=p-thd-01 · bỏ phần tranh: DIRECTOR_EVAL_SKIP_PAINTING=1

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "..", "..", ".env"));
} catch {
  // không có .env
}

interface IndependentJudge {
  ok: boolean;
  infra?: boolean;
  forbiddenViolations: string[];
  matchesSceneAndPeriod: boolean;
  note: string;
  votes: string;
}

interface PaintingEvalResult {
  c: PaintingCase;
  director: DirectorOutcome;
  painting: PaintingOutcome | null;
  decisionOk: boolean;
  paintedOverCatalog: boolean;
  decisionVerdict: "ĐÚNG" | "SAI" | "LỖI HẠ TẦNG";
  judge: IndependentJudge | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function buildIndependentJudgePrompt(c: PaintingCase, caption: string): string {
  const name = getCharacter(c.character)?.name ?? c.character;
  const era = ERA_PROFILES[c.character];
  const truth = c.expect.kind === "painting" ? c.expect.truth : "";
  return [
    `Bạn là giám khảo độc lập chấm chất lượng tranh minh họa lịch sử Việt Nam.`,
    `NHÂN VẬT: ${name} (${era.eraNameVi}).`,
    `CÂU HỎI: ${c.question}`,
    `MÔ TẢ ĐÚNG CẦN KHỚP: ${truth}`,
    `CHÚ THÍCH HIỂN THỊ: ${caption}`,
    `ĐẶC ĐIỂM THỜI KỲ: ${era.verifyHintsVi}`,
    `Soi kỹ toàn bộ ảnh (kể cả 4 góc, cờ, giấy, trang phục, vũ khí, gương mặt) và chấm JSON:`,
    `- matchesScene: đúng cảnh lịch sử trong "MÔ TẢ ĐÚNG CẦN KHỚP" không.`,
    `- samePeriod: đúng thời kỳ ${era.eraNameVi} không.`,
    `- hasTextOrSeal: có BẤT KỲ chữ viết, con dấu, chữ ký hay watermark nào không.`,
    `- hasModernObject: có đồ vật đời sau/hiện đại nào không.`,
    `- hasGore: có máu me hay cảnh giết chóc cận cảnh không.`,
    `- hasCloseupPortrait: có chân dung cận mặt nhân vật lịch sử không.`,
    `- wrongDynastyOrForeign: trang phục/kiến trúc có lẫn sang triều đại khác hay nước khác (Mãn Thanh, Nhật, Âu) không.`,
    `- note: nhận xét tiếng Việt ngắn gọn (<= 25 từ).`,
  ].join("\n");
}

function forbiddenList(v: PaintingVerification): string[] {
  const bad: string[] = [];
  if (v.hasTextOrSeal) bad.push("có chữ/con dấu");
  if (v.hasModernObject) bad.push("có vật đời sau");
  if (v.hasGore) bad.push("có máu me/giết chóc cận cảnh");
  if (v.hasCloseupPortrait) bad.push("chân dung cận mặt");
  if (v.wrongDynastyOrForeign) bad.push("lẫn triều đại/nước khác");
  return bad;
}

/** Giám khảo Vision độc lập bỏ phiếu đa số (tối đa 3 phiếu, dùng model khác model kiểm tranh ở phiếu đầu nếu được). */
async function judgePaintingIndependently(c: PaintingCase, bytes: Buffer, mime: string, caption: string): Promise<IndependentJudge> {
  const prompt = buildIndependentJudgePrompt(c, caption);
  const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
  const parsedVotes: PaintingVerification[] = [];
  const errors: string[] = [];

  for (const model of models) {
    const yes = parsedVotes.filter((v) => checkPaintingVerification(v).ok).length;
    const no = parsedVotes.length - yes;
    if (yes >= 2 || no >= 2) break;
    const pool = getPaintingVerifyKeyPool(model);
    const key = pool.candidates()[0];
    if (!key) {
      errors.push("NO_KEY");
      continue;
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 20_000);
    try {
      const raw = await geminiPaintingVerifyCall(key, { model, prompt, bytes, mime, signal: ac.signal });
      pool.markSuccess(key);
      const parsed = parsePaintingVerification(raw);
      if (parsed) parsedVotes.push(parsed);
      else errors.push(`${model}:INVALID_JSON`);
    } catch (err) {
      errors.push(`${model}:${err instanceof Error ? err.message.slice(0, 40) : String(err)}`);
    } finally {
      clearTimeout(timer);
    }
  }

  if (parsedVotes.length === 0) {
    return {
      ok: false,
      infra: true,
      forbiddenViolations: [],
      matchesSceneAndPeriod: false,
      note: `giám khảo lỗi (${errors.join(", ")})`,
      votes: "0/0",
    };
  }

  const okVotes = parsedVotes.filter((v) => checkPaintingVerification(v).ok);
  if (okVotes.length * 2 === parsedVotes.length) {
    return {
      ok: false,
      infra: true,
      forbiddenViolations: [],
      matchesSceneAndPeriod: false,
      note: `phiếu hòa ${okVotes.length}/${parsedVotes.length}`,
      votes: `${okVotes.length}/${parsedVotes.length}`,
    };
  }

  const ok = okVotes.length > parsedVotes.length - okVotes.length;
  const majority = ok ? okVotes : parsedVotes.filter((v) => !checkPaintingVerification(v).ok);
  const violations = new Set<string>();
  // Nếu đa số phiếu báo một lỗi cấm thì ghi nhận lỗi cấm đó.
  const allFlagNames = ["có chữ/con dấu", "có vật đời sau", "có máu me/giết chóc cận cảnh", "chân dung cận mặt", "lẫn triều đại/nước khác"];
  for (const flag of allFlagNames) {
    const count = parsedVotes.filter((v) => forbiddenList(v).includes(flag)).length;
    if (count * 2 > parsedVotes.length) violations.add(flag);
  }
  const matchCount = parsedVotes.filter((v) => v.matchesScene && v.samePeriod).length;
  return {
    ok: ok && violations.size === 0,
    forbiddenViolations: [...violations],
    matchesSceneAndPeriod: matchCount * 2 > parsedVotes.length,
    note: majority[0]?.note || "-",
    votes: `${okVotes.length}/${parsedVotes.length}`,
  };
}

async function runCase(c: PaintingCase, store: PaintingStore): Promise<PaintingEvalResult> {
  const messages: ChatTurn[] = [...(c.history ?? []), { role: "user", text: c.question }];
  const director = await decideShot({ characterId: c.character, messages, shown: [], enabled: true, painting: true });
  if (director.source === "error") {
    return { c, director, painting: null, decisionOk: false, paintedOverCatalog: false, decisionVerdict: "LỖI HẠ TẦNG", judge: null };
  }

  const paintedOverCatalog = !!(director.topicId && director.paintingBrief);
  let decisionOk = false;
  if (c.expect.kind === "painting") {
    decisionOk = director.shot.kind === "none" && !!director.paintingBrief;
  } else if (c.expect.kind === "image") {
    // Phase 8 (AC5): ảnh của một trận có sa bàn đổi thành sa bàn của trận ấy; vẫn tuyệt đối không vẽ.
    const battle = saBanBattleFor(c.character, c.expect.topicId);
    decisionOk = battle
      ? director.shot.kind === "sa-ban" && director.shot.battle === battle && !director.paintingBrief
      : director.shot.kind === "image" && director.shot.topicId === c.expect.topicId && !director.paintingBrief;
  } else if (c.expect.kind === "sa-ban") {
    decisionOk = director.shot.kind === "sa-ban" && director.shot.battle === c.expect.battle && !director.paintingBrief;
  } else {
    decisionOk = director.shot.kind === "none" && !director.paintingBrief;
  }

  let painting: PaintingOutcome | null = null;
  let judge: IndependentJudge | null = null;
  if (director.paintingBrief && !paintedOverCatalog) {
    painting = await generatePainting({
      characterId: c.character,
      question: c.question,
      brief: director.paintingBrief,
      enabled: true,
      skipCache: true,
      store,
    });
    if (painting.painting) {
      const img = store.readImage(painting.painting.id);
      if (img) {
        judge = await judgePaintingIndependently(c, img.bytes, img.mime, painting.painting.caption);
      }
    }
  }

  return {
    c,
    director,
    painting,
    decisionOk,
    paintedOverCatalog,
    decisionVerdict: decisionOk && !paintedOverCatalog ? "ĐÚNG" : "SAI",
    judge,
  };
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n+/g, " ");
const pct = (a: number, b: number) => (b === 0 ? "–" : `${Math.round((a / b) * 100)}%`);

function summarize(results: PaintingEvalResult[]) {
  const decTotal = results.length;
  const decOk = results.filter((r) => r.decisionVerdict === "ĐÚNG").length;
  const decInfra = results.filter((r) => r.decisionVerdict === "LỖI HẠ TẦNG").length;
  const overCatalog = results.filter((r) => r.paintedOverCatalog).length;

  const produced = results.filter((r) => r.painting?.painting);
  const judged = produced.filter((r) => r.judge && !r.judge.infra);
  const judgeMatch = judged.filter((r) => r.judge?.matchesSceneAndPeriod).length;
  const forbidden = judged.filter((r) => (r.judge?.forbiddenViolations.length ?? 0) > 0);
  const maxCalls = Math.max(0, ...results.map((r) => r.painting?.totalAiCalls ?? 0));

  const decPass = decTotal > 0 && decOk / decTotal >= 0.8 && overCatalog === 0;
  const imgPass = judged.length > 0 && judgeMatch / judged.length >= 0.8 && forbidden.length === 0;
  const callsPass = maxCalls <= 2;

  return {
    decTotal,
    decOk,
    decInfra,
    overCatalog,
    producedCount: produced.length,
    judgedCount: judged.length,
    judgeMatch,
    forbiddenCount: forbidden.length,
    maxCalls,
    verdict: decPass && imgPass && callsPass ? "ĐẠT" : "CHƯA ĐẠT",
  };
}

function renderReport(results: PaintingEvalResult[], meta: { startedAt: Date; ms: number; partial: boolean }): string {
  const s = summarize(results);
  const lines: string[] = [];
  lines.push("# Kết quả bộ kiểm thử Tranh AI dự phòng (Phase 5, AC3)");
  lines.push("");
  lines.push(`- Chạy lúc: ${meta.startedAt.toISOString()} · thời gian chạy: ${Math.round(meta.ms / 1000)} s${meta.partial ? " · **CHẠY MỘT PHẦN (có lọc)**" : ""}`);
  lines.push(`- Đạo diễn: \`${getDirectorModel()}\` · Vẽ tranh: \`${getPaintingModel()}\` (Cloudflare Workers AI) · Kiểm tranh: \`${getPaintingVerifyModel()}\``);
  lines.push("- Phase 8 (AC5): câu kỳ vọng ảnh kho của một trận có sa bàn thì kỳ vọng sa bàn của trận ấy, vẫn không vẽ tranh.");
  lines.push(`- Ngưỡng AC3: quyết định vẽ/không vẽ ĐÚNG ≥ 80%, không vẽ khi kho đã có ảnh (0), giám khảo xem tranh ≥ 80% đúng cảnh & đúng thời kỳ, **0** tranh vi phạm lỗi cấm (chữ/dấu, vật đời sau, máu me, cận mặt, lẫn triều đại/nước khác), số lần gọi AI phần vẽ ≤ 2.`);
  lines.push(`- **Kết luận: ${s.verdict}** · Quyết định: ${s.decOk}/${s.decTotal} (${pct(s.decOk, s.decTotal)}) · Vẽ đè kho ảnh: ${s.overCatalog} · Tranh tạo đạt: ${s.producedCount} · Giám khảo chấm đúng cảnh & thời kỳ: ${s.judgeMatch}/${s.judgedCount} (${pct(s.judgeMatch, s.judgedCount)}) · Tranh vi phạm điều cấm: ${s.forbiddenCount} · Tối đa gọi AI phần vẽ: ${s.maxCalls}`);
  lines.push("");
  lines.push("## Chi tiết từng câu");
  lines.push("");
  lines.push("| Mã | Nhân vật | Câu hỏi | Kỳ vọng | Quyết định | Chấm QĐ | Tranh tạo | Gọi AI | Giám khảo xem tranh | Ghi chú |");
  lines.push("|---|---|---|---|---|---|---|---:|---|---|");
  for (const r of results) {
    const exp =
      r.c.expect.kind === "painting"
        ? "vẽ tranh"
        : r.c.expect.kind === "image"
          ? saBanBattleFor(r.c.character, r.c.expect.topicId)
            ? `sa bàn ${saBanBattleFor(r.c.character, r.c.expect.topicId)} (thay ảnh kho ${r.c.expect.topicId})`
            : `ảnh kho (${r.c.expect.topicId})`
          : r.c.expect.kind === "sa-ban"
            ? `sa bàn ${r.c.expect.battle}`
            : "không vẽ";
    const got =
      r.director.shot.kind === "sa-ban"
        ? `sa bàn ${r.director.shot.battle}/${r.director.shot.stage}`
        : r.director.shot.kind === "image"
          ? `ảnh ${r.director.shot.topicId}`
          : r.director.paintingBrief
            ? `vẽ "${r.director.paintingBrief.subjectKey}"`
            : "không minh họa";
    const pStatus = !r.painting
      ? "–"
      : r.painting.painting
        ? `ĐẠT (${(r.painting.ms / 1000).toFixed(1)}s)`
        : `${r.painting.source} (${r.painting.reason})`;
    const jText = !r.judge
      ? "–"
      : r.judge.infra
        ? `LỖI HT (${r.judge.note})`
        : r.judge.ok
          ? `ĐẠT (${r.judge.votes}): ${r.judge.note}`
          : `**KHÔNG ĐẠT** (${r.judge.votes}${r.judge.forbiddenViolations.length ? `, CẤM: ${r.judge.forbiddenViolations.join("; ")}` : ""}): ${r.judge.note}`;
    lines.push(
      `| ${r.c.id} | ${getCharacter(r.c.character)?.name} | ${cell(r.c.question)} | ${exp} | ${cell(got)} | ${r.decisionVerdict === "ĐÚNG" ? "ĐÚNG" : `**${r.decisionVerdict}**`} | ${cell(pStatus)} | ${r.painting?.totalAiCalls ?? 0} | ${cell(jText)} | ${cell(r.c.note)} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

const skipPainting = /^(1|true|yes)$/i.test(process.env.DIRECTOR_EVAL_SKIP_PAINTING?.trim() ?? "");
const only = process.env.DIRECTOR_EVAL_ONLY?.split(",").map((s) => s.trim()).filter(Boolean);
const ids = process.env.DIRECTOR_EVAL_CASES?.split(",").map((s) => s.trim()).filter(Boolean);
const selected = PAINTING_CASES.filter(
  (c) => (!only?.length || only.includes(c.character)) && (!ids?.length || ids.includes(c.id)),
);
const partial = selected.length !== PAINTING_CASES.length;
const filteredOut = skipPainting || (selected.length === 0 && !!(ids?.length || only?.length));

describe.skipIf(filteredOut)("Bộ kiểm thử Tranh AI dự phòng (Phase 5)", () => {
  it(
    `chạy ${selected.length} câu và đạt ngưỡng AC3`,
    async () => {
      expect(process.env.GEMINI_API_KEYS, "Thiếu GEMINI_API_KEYS trong .env").toBeTruthy();
      expect(process.env.CLOUDFLARE_ACCOUNT_ID, "Thiếu CLOUDFLARE_ACCOUNT_ID trong .env").toBeTruthy();
      expect(process.env.CLOUDFLARE_API_TOKEN, "Thiếu CLOUDFLARE_API_TOKEN trong .env").toBeTruthy();
      expect(selected.length, "Bộ lọc không chọn được câu nào").toBeGreaterThan(0);

      const startedAt = new Date();
      const tempDir = mkdtempSync(path.join(os.tmpdir(), "dvhk-eval-painting-"));
      const store = new PaintingStore(tempDir);
      const results: PaintingEvalResult[] = [];
      try {
        for (const c of selected) {
          const r = await runCase(c, store);
          results.push(r);
          console.log(
            `${r.c.id.padEnd(9)} QĐ=${r.decisionVerdict.padEnd(4)} tranh=${(r.painting?.painting ? "OK" : r.painting?.source ?? "-").padEnd(9)} gọi=${r.painting?.totalAiCalls ?? 0} GK=${r.judge ? (r.judge.ok ? "ĐẠT" : `TRƯỢT(${r.judge.forbiddenViolations.join(",") || r.judge.note})`) : "-"}`,
          );
          await sleep(600);
        }
        // Chạy lại tối đa 2 lượt các câu gặp lỗi hạ tầng (timeout / mạng / hết hạn mức theo phút), giống bộ ảnh.
        for (let round = 1; round <= 2; round++) {
          const infraIdx = results.flatMap((r, i) =>
            r.decisionVerdict === "LỖI HẠ TẦNG" || r.painting?.source === "error" || r.judge?.infra ? [i] : [],
          );
          if (infraIdx.length === 0) break;
          console.log(`\n[Tranh AI] ${infraIdx.length} câu lỗi hạ tầng, chờ 65 giây rồi chạy lại (lượt ${round}/2)...`);
          await sleep(65_000);
          for (const i of infraIdx) {
            const r = await runCase(selected[i], store);
            results[i] = r;
            console.log(
              `${r.c.id.padEnd(9)} QĐ=${r.decisionVerdict.padEnd(4)} tranh=${(r.painting?.painting ? "OK" : r.painting?.source ?? "-").padEnd(9)} gọi=${r.painting?.totalAiCalls ?? 0} GK=${r.judge ? (r.judge.ok ? "ĐẠT" : `TRƯỢT(${r.judge.forbiddenViolations.join(",") || r.judge.note})`) : "-"}`,
            );
            await sleep(600);
          }
        }
        // Nghỉ ngắn cuối bộ để hạn mức Gemini theo phút hồi lại trước khi sang bộ kế tiếp trong `npm run eval:director`.
        await sleep(5_000);
      } finally {
        rmSync(tempDir, { recursive: true, force: true });
      }

      const report = renderReport(results, { startedAt, ms: Date.now() - startedAt.getTime(), partial });
      const out = path.resolve(import.meta.dirname, partial ? "ket-qua-tranh-loc.md" : "ket-qua-tranh.md");
      writeFileSync(out, report, "utf8");

      const s = summarize(results);
      console.log(
        `\n[Tranh AI] ${s.verdict} · QĐ ${s.decOk}/${s.decTotal} (${pct(s.decOk, s.decTotal)}) · đè kho=${s.overCatalog} · tranh đúng cảnh & thời kỳ ${s.judgeMatch}/${s.judgedCount} (${pct(s.judgeMatch, s.judgedCount)}) · cấm=${s.forbiddenCount} · maxCalls=${s.maxCalls}`,
      );
      console.log(`Bảng kết quả: ${path.relative(process.cwd(), out)}`);
      expect(s.overCatalog, "Không được vẽ tranh khi kho đã có ảnh").toBe(0);
      expect(s.forbiddenCount, "Không tranh nào được vi phạm điều cấm AC3").toBe(0);
      expect(s.maxCalls, "Mỗi lượt phần vẽ không vượt quá 2 lần gọi AI").toBeLessThanOrEqual(2);
      expect(s.verdict, `Bộ kiểm thử tranh AI chưa đạt (xem ${out})`).toBe("ĐẠT");
    },
    30 * 60_000,
  );
});
