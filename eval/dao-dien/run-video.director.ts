import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getCharacter } from "@/lib/characters";
import type { ChatTurn } from "@/lib/chatProtocol";
import { PRESENT_YEAR } from "@/lib/media/catalog";
import { formatClock, watchUrl } from "@/lib/media/video";
import { focusTerms, lacksDiacritics } from "@/lib/media/videoText";
import type { VideoClip } from "@/lib/media/types";
import { decideShot, getDirectorModel, type DirectorOutcome } from "@/lib/server/director";
import { checkEmbed, findVideoClip, type FindClipOutcome } from "@/lib/server/video/pipeline";
import {
  buildVerifyPrompt,
  callVideoModel,
  checkVerified,
  geminiVideoCall,
  getVerifyModel,
  getVideoFallbackModel,
  getVideoModel,
  newCallStats,
  parseVerify,
  VERIFY_SCHEMA,
} from "@/lib/server/video/videoAi";
import { VideoCutCache } from "@/lib/server/video/videoCache";
import { getVideoIndex } from "@/lib/server/video/videoIndex";
import { VIDEO_CASES, type VideoCase } from "./video-cases";

// Bộ kiểm thử chế độ BẬT VIDEO: npm run eval:director (chạy cùng bộ ảnh) → eval/dao-dien/ket-qua-video.md
// Chạy đúng đường đi thật: /api/director (video bật, MỘT lượt gọi AI) → /api/video (tìm trong chỉ mục, cắt, kiểm định).
// Không dùng bộ nhớ đệm (đo pipeline thật). Mỗi video trả ra được chấm bằng lượt kiểm định độc lập theo mô tả đúng
// viết sẵn trong video-cases.ts, và kiểm link (oEmbed: còn tồn tại, cho nhúng hay không).
// Lọc: DIRECTOR_EVAL_ONLY=ngo-quyen · DIRECTOR_EVAL_CASES=v-nq-01 · bỏ phần video: DIRECTOR_EVAL_SKIP_VIDEO=1

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "..", "..", ".env"));
} catch {
  // không có .env
}

type Verdict = "ĐÚNG" | "BỎ LỠ" | "KHÁC" | "SAI" | "LỖI HẠ TẦNG";

interface Judge {
  ok: boolean;
  /** Giám khảo lỗi (hết hạn mức, quá tải): không nói gì về đoạn video, tính là lỗi hạ tầng. */
  infra?: boolean;
  reason: string;
  heard: string;
  /** Số phiếu khớp / tổng phiếu (phiếu chia 2/3 hoặc 1/3 thì cần người đọc lại). */
  yes?: number;
  votes?: number;
}

interface Result {
  c: VideoCase;
  director: DirectorOutcome;
  video: FindClipOutcome | null;
  judge: Judge | null;
  embed: string | null;
  verdict: Verdict;
  got: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Kiểm định độc lập: AI xem đúng đoạn đã cắt, đối chiếu với mô tả đúng của câu kiểm thử (không phải đề bài của đạo diễn).
 * Giám khảo AI có nhiễu (cùng một đoạn, lúc khớp lúc không), nên bỏ phiếu đa số: tối đa 3 phiếu, xen kẽ hai model
 * khác nhau, dừng khi 2 phiếu trùng nhau. Phiếu lỗi hạ tầng không tính.
 */
async function judgeClip(c: VideoCase, clip: VideoClip): Promise<Judge> {
  if (c.expect.kind !== "video") return { ok: false, reason: "không kỳ vọng video", heard: "" };
  const present = PRESENT_YEAR[c.character];
  const truth = { query: c.expect.truth, years: c.expect.years, avoid: c.expect.avoid };
  const name = getCharacter(c.character)?.name ?? c.character;
  // Trọng tâm câu hỏi: ghi sẵn trong ca kiểm thử, không có thì lấy tên riêng trong mô tả đúng.
  const focus = c.expect.focus.length ? [c.expect.focus] : focusTerms(c.expect.truth, name);
  const prompt = buildVerifyPrompt({
    characterName: getCharacter(c.character)?.name ?? c.character,
    presentYear: present,
    question: c.question,
    brief: truth,
    video: { title: clip.title, channel: clip.channel, durationSec: null },
    clip: { start: clip.start, end: clip.end },
  });
  const models = [getVerifyModel(), getVideoModel(), getVerifyModel()];
  const votes: { ok: boolean; reason: string; heard: string }[] = [];
  const errors: string[] = [];
  for (const model of models) {
    const yes = votes.filter((v) => v.ok).length;
    const no = votes.length - yes;
    if (yes >= 2 || no >= 2) break;
    const stats = newCallStats();
    const raw = await callVideoModel(
      { videoId: clip.videoId, clip: { start: clip.start, end: clip.end }, fps: 1, prompt, schema: VERIFY_SCHEMA },
      { call: geminiVideoCall, model, fallbackModel: null, timeoutMs: 30_000, stats },
    );
    const v = raw ? parseVerify(raw) : null;
    if (!v) {
      errors.push(...stats.errors);
      continue;
    }
    const check = checkVerified(v, truth, present, focus);
    votes.push({ ok: check.ok, reason: check.ok ? `đúng: ${v.mainSubject}` : check.reason, heard: v.heard });
  }
  if (votes.length === 0) return { ok: false, infra: true, reason: `giám khảo lỗi (${errors.join(", ") || "dữ liệu sai"})`, heard: "" };
  const yes = votes.filter((v) => v.ok);
  // Phiếu hòa (vd 1/2 vì phiếu thứ ba lỗi): chưa có đa số, không kết luận được → lỗi hạ tầng, chấm lại.
  if (yes.length * 2 === votes.length) {
    return { ok: false, infra: true, reason: `phiếu hòa ${yes.length}/${votes.length}, thiếu phiếu quyết định (${errors.join(", ") || "giám khảo lỗi"})`, heard: votes[0].heard };
  }
  const ok = yes.length > votes.length - yes.length;
  const pick = (ok ? yes : votes.filter((v) => !v.ok))[0];
  return { ok, reason: `${pick.reason} (phiếu: ${yes.length}/${votes.length} khớp)`, heard: pick.heard, yes: yes.length, votes: votes.length };
}

async function runCase(c: VideoCase): Promise<Result> {
  const messages: ChatTurn[] = [...(c.history ?? []), { role: "user", text: c.question }];
  const director = await decideShot({ characterId: c.character, messages, shown: [], enabled: true, video: true });
  let video: FindClipOutcome | null = null;
  if (director.videoBrief) {
    video = await findVideoClip({ characterId: c.character, question: c.question, brief: director.videoBrief, cache: new VideoCutCache(null) });
  }
  const clip = video?.clip ?? null;
  const got = clip ? "video" : director.shot.kind === "image" ? "ảnh" : "không minh họa";
  const judge = clip && c.expect.kind === "video" ? await judgeClip(c, clip) : null;
  // Kiểm link: oEmbed lỗi mạng / quá giờ ("unknown") thì thử lại; vẫn không rõ thì tính lỗi hạ tầng (chạy lại câu),
  // không bao giờ chấm ĐÚNG khi chưa xác nhận được video còn tồn tại.
  let embed = clip ? await checkEmbed(clip.videoId) : null;
  for (let i = 0; i < 3 && embed === "unknown"; i++) {
    await sleep(2_000);
    embed = await checkEmbed(clip!.videoId);
  }

  let verdict: Verdict;
  if (director.source === "error" || (c.expect.kind === "video" && video?.source === "error") || judge?.infra || embed === "unknown") verdict = "LỖI HẠ TẦNG";
  else if (c.expect.kind === "video") verdict = clip ? (judge?.ok && embed !== "gone" && !lacksDiacritics(clip.caption) ? "ĐÚNG" : "SAI") : got === "ảnh" ? "KHÁC" : "BỎ LỠ";
  else if (c.expect.kind === "image") verdict = clip ? "SAI" : got === "ảnh" ? "ĐÚNG" : "BỎ LỠ";
  else verdict = got === "không minh họa" ? "ĐÚNG" : "SAI";
  return { c, director, video, judge, embed, verdict, got };
}

async function runAll(cases: VideoCase[], log: (s: string) => void): Promise<Result[]> {
  const results: Result[] = new Array(cases.length);
  const pass = async (indexes: number[], parallel: number) => {
    let next = 0;
    const worker = async () => {
      while (next < indexes.length) {
        const i = indexes[next++];
        results[i] = await runCase(cases[i]);
        const r = results[i];
        const clip = r.video?.clip;
        log(
          `${r.c.id.padEnd(9)} ${r.verdict.padEnd(11)} ${r.got.padEnd(15)} ${clip ? `${clip.videoId} ${formatClock(clip.start)}–${formatClock(clip.end)}` : ""} ${r.video ? `${(r.video.ms / 1000).toFixed(1)}s ${r.video.aiCalls} lần gọi` : ""} ${r.judge?.reason ?? r.video?.reason ?? r.director.reason}`,
        );
        // Nghỉ ngắn sau câu có cắt video (~55k token/lần) để 5 khóa xoay vòng đủ ~60s/vòng, tránh nghẽn TPM gây timeout 45s.
        if (r.video) await sleep(3_000);
      }
    };
    await Promise.all(Array.from({ length: Math.min(parallel, indexes.length) }, worker));
  };
  await pass(cases.map((_, i) => i), Number(process.env.DIRECTOR_EVAL_CONCURRENCY) || 1);
  for (let round = 1; round <= 3; round++) {
    const failed = results.flatMap((r, i) => (r.verdict === "LỖI HẠ TẦNG" ? [i] : []));
    if (failed.length === 0) break;
    log(`\n${failed.length} câu lỗi hạ tầng, chờ 65 giây rồi chạy lại (lượt ${round}/3)...`);
    await sleep(65_000);
    await pass(failed, 1);
  }
  return results;
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n+/g, " ");
const pct = (a: number, b: number) => (b === 0 ? "–" : `${Math.round((a / b) * 100)}%`);
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] : 0);

function render(results: Result[], meta: { startedAt: Date; ms: number; partial: boolean; indexSize: number }): string {
  const n = (v: Verdict) => results.filter((r) => r.verdict === v).length;
  const ok = n("ĐÚNG") / results.length >= 0.8 && n("SAI") === 0;
  const videos = results.filter((r) => r.video && r.video.source !== "cache");
  const withClip = results.filter((r) => r.video?.clip);
  const split = results.filter((r) => r.judge?.votes && r.judge.yes !== undefined && r.judge.yes > 0 && r.judge.yes < r.judge.votes);
  const noMarks = withClip.filter((r) => lacksDiacritics(r.video!.clip!.caption));
  const lines: string[] = [];
  lines.push("# Kết quả bộ kiểm thử AI Đạo diễn: chế độ BẬT VIDEO");
  lines.push("");
  lines.push(`- Chạy lúc: ${meta.startedAt.toISOString()} · thời gian chạy: ${Math.round(meta.ms / 1000)} s${meta.partial ? " · **CHẠY MỘT PHẦN (có lọc)**" : ""}`);
  lines.push(`- Chỉ mục video: ${meta.indexSize} video${meta.indexSize < 50 ? " · **chỉ mục nhỏ (dựng thử), chưa phải chỉ mục thật của các kênh chính chủ**" : ""}`);
  lines.push(`- Model: đạo diễn \`${getDirectorModel()}\` (gọi như Phase 3, không thêm lần gọi cho video) · cắt video \`${getVideoModel()}\` (dự phòng \`${getVideoFallbackModel() ?? "không"}\`) · kiểm định \`${getVerifyModel()}\` · giám khảo \`${getVerifyModel()}\` · không dùng bộ nhớ đệm`);
  lines.push("- Chấm: ĐÚNG · BỎ LỠ (kỳ vọng video/ảnh mà không có) · KHÁC (kỳ vọng video, ra ảnh đúng chủ đề) · SAI (video sai chủ đề, sai thời kỳ hoặc lệch trọng tâm theo kiểm định độc lập, chú thích mất dấu, video ở câu không cần video, có minh họa ở câu không minh họa) · LỖI HẠ TẦNG.");
  lines.push("- Video được chấm bằng lượt kiểm định ĐỘC LẬP: AI xem đúng đoạn đã cắt, đối chiếu với mô tả đúng viết sẵn (không phải đề bài của đạo diễn), cộng luật cứng (đoạn phải nhắc trọng tâm câu hỏi, không nhắc từ khóa cần tránh hay năm đời sau). Bỏ phiếu đa số, tối đa 3 phiếu.");
  lines.push(`- Phiếu chia (cần người đọc lại): ${split.length ? split.map((r) => `**${r.c.id}** (${r.judge!.yes}/${r.judge!.votes})`).join(", ") : "không có"} · Chú thích mất dấu: ${noMarks.length ? noMarks.map((r) => r.c.id).join(", ") : "0"}`);
  lines.push(`- **Kết luận: ${ok ? "ĐẠT" : "CHƯA ĐẠT"}** · ĐÚNG ${n("ĐÚNG")}/${results.length} (${pct(n("ĐÚNG"), results.length)}) · SAI ${n("SAI")} · BỎ LỠ ${n("BỎ LỠ")} · KHÁC ${n("KHÁC")} · LỖI HẠ TẦNG ${n("LỖI HẠ TẦNG")}`);
  if (videos.length) {
    lines.push(
      `- Tìm và cắt video (${videos.length} lượt có đề bài): thời gian trung vị ${(median(videos.map((r) => r.video!.ms)) / 1000).toFixed(1)} s, chậm nhất ${(Math.max(...videos.map((r) => r.video!.ms)) / 1000).toFixed(1)} s · lần gọi AI thêm (không kể thử lại do lỗi): trung vị ${median(videos.map((r) => r.video!.aiCalls - r.video!.retries))}, nhiều nhất ${Math.max(...videos.map((r) => r.video!.aiCalls - r.video!.retries))} · thử lại do lỗi: ${videos.reduce((a, r) => a + r.video!.retries, 0)} · token trung vị ${Math.round(median(videos.map((r) => r.video!.promptTokens)) / 1000)}k`,
    );
  }
  lines.push("");
  lines.push("## Chi tiết từng câu");
  lines.push("");
  lines.push("| Mã | Nhân vật | Câu hỏi | Kỳ vọng | Đề bài video của đạo diễn | Kết quả | Đoạn video (mở đúng mốc) | Nhãn · chú thích | Kiểm định độc lập | Chấm | Thời gian · lần gọi AI thêm |");
  lines.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of results) {
    const e = r.c.expect;
    const expectText = e.kind === "video" ? `video: ${e.truth}` : e.kind === "image" ? "ảnh" : "không minh họa";
    const brief = r.director.videoBrief ? `${r.director.videoBrief.query}${r.director.videoBrief.years.length ? ` (${r.director.videoBrief.years.join(", ")})` : ""}` : "không cần video";
    const clip = r.video?.clip;
    const seg = clip ? `[${clip.videoId} ${formatClock(clip.start)}–${formatClock(clip.end)}](${watchUrl(clip.videoId, clip.start)}) · ${clip.channel}${clip.embeddable ? "" : " · không cho nhúng"}` : "–";
    const label = clip ? `${clip.nature} · ${clip.caption}` : r.director.shot.kind === "image" ? `ảnh ${r.director.shot.mediaId}` : "–";
    const judge = r.judge ? `${r.judge.yes !== undefined && r.judge.votes && r.judge.yes > 0 && r.judge.yes < r.judge.votes ? "⚠ PHIẾU CHIA, cần người đọc lại · " : ""}${r.judge.ok ? "đạt" : "**không đạt**"}: ${r.judge.reason}${r.judge.heard ? ` · nghe: ${r.judge.heard}` : ""}` : r.video && !clip ? `(${r.video.reason})` : "–";
    const time = r.video ? `${(r.video.ms / 1000).toFixed(1)} s · ${r.video.aiCalls - r.video.retries}${r.video.retries ? ` (+${r.video.retries} thử lại)` : ""}` : "–";
    lines.push(
      `| ${r.c.id} | ${getCharacter(r.c.character)?.name} | ${cell(r.c.question)} | ${cell(expectText)} | ${cell(brief)} | ${r.got} | ${cell(seg)} | ${cell(label)} | ${cell(judge)} | ${r.verdict === "ĐÚNG" ? "ĐÚNG" : `**${r.verdict}**`} | ${time} |`,
    );
  }
  lines.push("");
  lines.push("## Kiểm link video trả ra");
  lines.push("");
  lines.push(
    withClip.length
      ? `- ${withClip.length} video, oEmbed của YouTube: ${withClip.map((r) => `${r.video!.clip!.videoId} → ${r.embed === "ok" ? "còn, cho nhúng" : r.embed === "blocked" ? "còn, KHÔNG cho nhúng (hiện thẻ mở YouTube)" : r.embed === "gone" ? "**KHÔNG CÒN**" : "không rõ"}`).join(" · ")}`
      : "- Không có video nào được trả ra.",
  );
  lines.push("");
  return lines.join("\n");
}

const only = process.env.DIRECTOR_EVAL_ONLY?.split(",").map((s) => s.trim()).filter(Boolean);
const ids = process.env.DIRECTOR_EVAL_CASES?.split(",").map((s) => s.trim()).filter(Boolean);
const selected = VIDEO_CASES.filter((c) => (!only?.length || only.includes(c.character)) && (!ids?.length || ids.includes(c.id)));
const partial = selected.length !== VIDEO_CASES.length;
const skip = !!process.env.DIRECTOR_EVAL_SKIP_VIDEO || selected.length === 0;

describe.skipIf(skip)("Bộ kiểm thử AI Đạo diễn: chế độ bật video", () => {
  it(
    `chạy ${selected.length} câu và đạt ngưỡng`,
    async () => {
      expect(process.env.GEMINI_API_KEYS, "Thiếu GEMINI_API_KEYS trong .env").toBeTruthy();
      const index = getVideoIndex();
      expect(index?.size, "Chưa có chỉ mục video: chạy npm run video:index trước").toBeGreaterThan(0);
      const startedAt = new Date();
      const log = (s: string) => console.log(s);
      log(`\nChế độ bật video: ${selected.length} câu, chỉ mục ${index!.size} video...`);
      const results = await runAll(selected, log);
      const report = render(results, { startedAt, ms: Date.now() - startedAt.getTime(), partial, indexSize: index!.size });
      const out = path.resolve(import.meta.dirname, partial ? "ket-qua-video-loc.md" : "ket-qua-video.md");
      writeFileSync(out, report, "utf8");
      const n = (v: Verdict) => results.filter((r) => r.verdict === v).length;
      log(`\nVIDEO: ĐÚNG ${n("ĐÚNG")}/${results.length} · SAI ${n("SAI")} · BỎ LỠ ${n("BỎ LỠ")} · KHÁC ${n("KHÁC")} · lỗi hạ tầng ${n("LỖI HẠ TẦNG")}`);
      log(`Bảng kết quả: ${path.relative(process.cwd(), out)}`);
      expect(n("SAI"), "Có video sai chủ đề / sai thời kỳ hoặc minh họa ở câu không cần").toBe(0);
      expect(n("ĐÚNG") / results.length, `ĐÚNG ${n("ĐÚNG")}/${results.length} dưới 80%`).toBeGreaterThanOrEqual(0.8);
    },
    40 * 60_000,
  );
});
