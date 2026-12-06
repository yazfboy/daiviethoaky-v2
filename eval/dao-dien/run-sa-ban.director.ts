import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getCharacter } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";
import { PRESENT_YEAR } from "@/lib/media/catalog";
import { getBattleInfo, parseSaBanCode } from "@/lib/saBan/catalog";
import { decideShot, formatDirectorLog, getDirectorModel, type DirectorOutcome } from "@/lib/server/director";
import { isPaintingEnabled } from "@/lib/server/painting/paintingAi";
import { SA_BAN_CASES, type SaBanCase } from "./sa-ban-cases";

// Bộ kiểm thử sa bàn của AI Đạo diễn (Phase 8, AC4 và một phần AC5): chạy cùng `npm run eval:director`
// → eval/dao-dien/ket-qua-sa-ban.md. Chạy đúng đường đi của POST /api/director (decideShot), gọi Gemini thật,
// mỗi câu một lượt gọi đạo diễn (có thể gọi thêm một khóa khi lần đầu chậm quá 1,5 s, như mọi lượt từ Phase 3).
// Lọc: DIRECTOR_EVAL_CASES=sb-nq-01,sb-thd-03 · DIRECTOR_EVAL_ONLY=ngo-quyen (ghi ket-qua-sa-ban-loc.md)

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "..", "..", ".env"));
} catch {
  // không có .env: dùng biến môi trường sẵn có
}

type Verdict = "ĐÚNG" | "LỆCH GIAI ĐOẠN" | "BỎ LỠ" | "RA ẢNH/TRANH" | "SAI TRẬN" | "LỖI HẠ TẦNG";

interface CaseResult {
  c: SaBanCase;
  outcome: DirectorOutcome;
  /** "<trận>/<giai đoạn>" hoặc "none". */
  got: string;
  verdict: Verdict;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const battleOf = (code: string) => code.split("/")[0];

function judge(c: SaBanCase, o: DirectorOutcome): Verdict {
  if (o.source === "error") return "LỖI HẠ TẦNG";
  const got = o.shot.kind === "sa-ban" ? `${o.shot.battle}/${o.shot.stage}` : "none";
  if (got === c.expect || c.accept?.includes(got)) return "ĐÚNG";
  if (o.shot.kind === "sa-ban") {
    // Sa bàn của trận sau đời nhân vật, của trận khác, hay hiện ở câu không kể trận: lỗi nặng nhất.
    const year = getBattleInfo(o.shot.battle)?.year ?? Infinity;
    if (year > PRESENT_YEAR[c.character]) return "SAI TRẬN";
    if (c.expect === "none" || battleOf(c.expect) !== o.shot.battle) return "SAI TRẬN";
    return "LỆCH GIAI ĐOẠN";
  }
  if (c.expect === "none") return "ĐÚNG"; // không sa bàn; ảnh hay tranh ở câu này do bộ ảnh, bộ tranh chấm
  return o.shot.kind === "image" || o.paintingBrief ? "RA ẢNH/TRANH" : "BỎ LỠ";
}

async function runCase(c: SaBanCase): Promise<CaseResult> {
  const messages: ChatTurn[] = [...(c.history ?? []), { role: "user", text: c.question }];
  const outcome = await decideShot({
    characterId: c.character,
    messages,
    shown: [],
    open: c.open ?? null,
    enabled: true,
    painting: isPaintingEnabled(),
  });
  const got = outcome.shot.kind === "sa-ban" ? `${outcome.shot.battle}/${outcome.shot.stage}` : "none";
  return { c, outcome, got, verdict: judge(c, outcome) };
}

async function runAll(cases: SaBanCase[], concurrency: number, log: (s: string) => void): Promise<CaseResult[]> {
  const results: CaseResult[] = new Array(cases.length);
  const pass = async (indexes: number[], parallel: number) => {
    let next = 0;
    const worker = async () => {
      while (next < indexes.length) {
        const i = indexes[next++];
        results[i] = await runCase(cases[i]);
        const r = results[i];
        log(`${r.c.id.padEnd(10)} ${r.verdict.padEnd(15)} ${r.got.padEnd(28)} ${(r.outcome.ms / 1000).toFixed(2)}s  ${r.outcome.reason}`);
      }
    };
    await Promise.all(Array.from({ length: Math.min(parallel, indexes.length) }, worker));
  };
  await pass(cases.map((_, i) => i), concurrency);
  // Lỗi hạ tầng (hết hạn mức theo phút, mạng) không nói gì về chất lượng quyết định: chờ rồi chạy lại 2 lượt.
  for (let round = 1; round <= 2; round++) {
    const failed = results.flatMap((r, i) => (r.verdict === "LỖI HẠ TẦNG" ? [i] : []));
    if (failed.length === 0) break;
    log(`\n${failed.length} câu lỗi hạ tầng, chờ 65 giây rồi chạy lại (lượt ${round}/2)...`);
    await sleep(65_000);
    await pass(failed, 1);
  }
  return results;
}

// ───────────── Báo cáo ─────────────

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n+/g, " ");
const pct = (a: number, b: number) => (b === 0 ? "–" : `${Math.round((a / b) * 100)}%`);
const count = (rs: CaseResult[], v: Verdict) => rs.filter((r) => r.verdict === v).length;

/** Số câu có kỳ vọng sa bàn của từng nhân vật (AC4: mỗi nhân vật ít nhất 4). */
function positivesBy(cases: SaBanCase[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of cases) if (c.expect !== "none") m.set(c.character, (m.get(c.character) ?? 0) + 1);
  return m;
}

function overall(results: CaseResult[], partial: boolean) {
  const n = results.length;
  const correct = count(results, "ĐÚNG");
  const wrongBattle = count(results, "SAI TRẬN");
  const replaced = count(results, "RA ẢNH/TRANH");
  const infra = count(results, "LỖI HẠ TẦNG");
  const pos = positivesBy(results.map((r) => r.c));
  const characters = Object.keys(PRESENT_YEAR);
  // Bộ đủ cỡ chỉ xét khi chạy cả bộ (chạy lọc thì chỉ xét chất lượng các câu đã chạy).
  const sizeOk = partial || (n >= 16 && characters.every((id) => (pos.get(id) ?? 0) >= 4));
  const quality = (ok: number) => ok / n >= 0.8 && wrongBattle === 0 && replaced === 0;
  const verdict = !sizeOk
    ? "CHƯA ĐỦ CÂU"
    : quality(correct)
      ? "ĐẠT"
      : quality(correct + infra) && infra > 0
        ? "KHÔNG KẾT LUẬN ĐƯỢC"
        : "CHƯA ĐẠT";
  return { n, correct, wrongBattle, replaced, infra, pos, sizeOk, verdict };
}

function renderReport(results: CaseResult[], meta: { startedAt: Date; ms: number; partial: boolean }): string {
  const o = overall(results, meta.partial);
  const ai = results.filter((r) => r.outcome.source === "ai");
  const maxAttempts = Math.max(0, ...ai.map((r) => r.outcome.attempts));
  const hedged = ai.filter((r) => r.outcome.attempts > 1).length;
  const lines: string[] = [];
  lines.push("# Kết quả bộ kiểm thử sa bàn của AI Đạo diễn (Phase 8, AC4)");
  lines.push("");
  lines.push(`- Chạy lúc: ${meta.startedAt.toISOString()} · thời gian chạy: ${Math.round(meta.ms / 1000)} s${meta.partial ? " · **CHẠY MỘT PHẦN (có lọc)**" : ""}`);
  lines.push(`- Model đạo diễn: \`${getDirectorModel()}\` · tranh AI dự phòng: ${isPaintingEnabled() ? "bật" : "tắt"} (theo PAINTING_ENABLED)`);
  lines.push("- Chấm: ĐÚNG (đúng trận, đúng giai đoạn) · LỆCH GIAI ĐOẠN (đúng trận, khác giai đoạn) · BỎ LỠ (lẽ ra có sa bàn mà không có) · RA ẢNH/TRANH (lẽ ra sa bàn mà ra ảnh hay tranh) · SAI TRẬN (sa bàn của trận khác, trận sau đời nhân vật, hay hiện ở câu không kể trận) · LỖI HẠ TẦNG.");
  lines.push("- Ngưỡng: ít nhất 16 câu, mỗi nhân vật ít nhất 4 câu có kỳ vọng sa bàn; ĐÚNG ≥ 80%; SAI TRẬN = 0; RA ẢNH/TRANH = 0.");
  lines.push(
    `- **Kết luận: ${o.verdict}** · ĐÚNG ${o.correct}/${o.n} (${pct(o.correct, o.n)}) · đúng trận ${o.correct + count(results, "LỆCH GIAI ĐOẠN")}/${o.n} · LỆCH GIAI ĐOẠN ${count(results, "LỆCH GIAI ĐOẠN")} · BỎ LỠ ${count(results, "BỎ LỠ")} · RA ẢNH/TRANH ${o.replaced} · SAI TRẬN ${o.wrongBattle} · LỖI HẠ TẦNG ${o.infra}`,
  );
  lines.push(
    `- Số câu có kỳ vọng sa bàn theo nhân vật: ${[...o.pos].map(([id, k]) => `${getCharacter(id)?.name ?? id} ${k}`).join(", ") || "không có"}${o.sizeOk ? "" : " (**chưa đủ 4 câu mỗi nhân vật hoặc chưa đủ 16 câu**)"}`,
  );
  lines.push(
    `- Lượt gọi AI: sa bàn nằm trong cùng JSON với chủ đề ảnh, không có lượt gọi riêng. ${ai.length} câu có gọi AI; ${hedged} câu có gọi thêm một khóa vì lần đầu chậm quá 1,5 s hay lỗi (cơ chế có từ Phase 3); nhiều nhất ${maxAttempts} lần gọi một câu.`,
  );
  lines.push("");
  lines.push("## Chi tiết từng câu");
  lines.push("");
  lines.push("| Mã | Nhân vật | Câu hỏi | Sa bàn đang mở | Kỳ vọng | Kết quả | Chấm | Lý do của đạo diễn | Lượt gọi | Thời gian |");
  lines.push("|---|---|---|---|---|---|---|---|---:|---|");
  for (const r of results) {
    const exp = r.c.expect === "none" ? "không sa bàn" : r.c.expect;
    const accept = r.c.accept?.length ? ` (chấp nhận: ${r.c.accept.join(", ")})` : "";
    const other =
      r.outcome.shot.kind === "image" ? ` (ảnh ${r.outcome.shot.topicId})` : r.outcome.paintingBrief ? ` (vẽ "${r.outcome.paintingBrief.subjectKey}")` : "";
    const q = (r.c.history?.length ? "(nối tiếp) " : "") + r.c.question;
    lines.push(
      `| ${r.c.id} | ${getCharacter(r.c.character)?.name} | ${cell(q)} | ${r.c.open ?? "–"} | ${exp}${accept} | ${r.got === "none" ? "không sa bàn" : r.got}${other} | ${r.verdict === "ĐÚNG" ? "ĐÚNG" : `**${r.verdict}**`} | ${cell(r.outcome.reason + (r.outcome.error ? ` (${r.outcome.error})` : ""))} | ${r.outcome.attempts} | ${(r.outcome.ms / 1000).toFixed(2)} s |`,
    );
  }
  lines.push("");
  lines.push("## Log server của từng lượt");
  lines.push("");
  lines.push("```text");
  for (const r of results) lines.push(formatDirectorLog(r.c.character, [...(r.c.history ?? []), { role: "user", text: r.c.question }], r.outcome));
  lines.push("```");
  lines.push("");
  return lines.join("\n");
}

// ───────────── Chạy ─────────────

const only = process.env.DIRECTOR_EVAL_ONLY?.split(",").map((s) => s.trim()).filter(Boolean);
const ids = process.env.DIRECTOR_EVAL_CASES?.split(",").map((s) => s.trim()).filter(Boolean);
const selected = SA_BAN_CASES.filter((c) => (!only?.length || only.includes(c.character)) && (!ids?.length || ids.includes(c.id)));
const partial = selected.length !== SA_BAN_CASES.length;
const filteredOut = selected.length === 0 && !!(ids?.length || only?.length);

describe("bộ câu sa bàn", () => {
  it("mã câu không trùng; kỳ vọng và sa bàn đang mở là mã có thật, trong đời nhân vật", () => {
    expect(new Set(SA_BAN_CASES.map((c) => c.id)).size).toBe(SA_BAN_CASES.length);
    for (const c of SA_BAN_CASES) {
      for (const code of [c.expect, ...(c.accept ?? []), ...(c.open ? [c.open] : [])].filter((x) => x !== "none")) {
        const p = parseSaBanCode(code);
        expect(p, `${c.id}: ${code}`).not.toBeNull();
        expect(getBattleInfo(p!.battle)!.year, `${c.id}: ${code}`).toBeLessThanOrEqual(PRESENT_YEAR[c.character]);
      }
    }
  });
});

describe.skipIf(filteredOut)("Bộ kiểm thử sa bàn của AI Đạo diễn", () => {
  it(
    `chạy ${selected.length} câu và đạt ngưỡng`,
    async () => {
      expect(process.env.GEMINI_API_KEYS, "Thiếu GEMINI_API_KEYS trong .env").toBeTruthy();
      expect(selected.length, "Bộ lọc không chọn được câu nào").toBeGreaterThan(0);
      const startedAt = new Date();
      const log = (s: string) => console.log(s);
      log(`\nSa bàn: chạy ${selected.length} câu với model ${getDirectorModel()}...`);
      const results = await runAll(selected, Number(process.env.DIRECTOR_EVAL_CONCURRENCY) || 3, log);

      const report = renderReport(results, { startedAt, ms: Date.now() - startedAt.getTime(), partial });
      const out = path.resolve(import.meta.dirname, partial ? "ket-qua-sa-ban-loc.md" : "ket-qua-sa-ban.md");
      writeFileSync(out, report, "utf8");

      const o = overall(results, partial);
      log(`\nSa bàn: ĐÚNG ${o.correct}/${o.n} (${pct(o.correct, o.n)}) · SAI TRẬN ${o.wrongBattle} · RA ẢNH/TRANH ${o.replaced} · lỗi hạ tầng ${o.infra} → ${o.verdict}`);
      log(`Bảng kết quả: ${path.relative(process.cwd(), out)}`);
      expect(o.verdict, `Sa bàn chưa đạt: ĐÚNG ${o.correct}/${o.n}, SAI TRẬN ${o.wrongBattle}, RA ẢNH/TRANH ${o.replaced}`).toBe("ĐẠT");
    },
    30 * 60_000,
  );
});
