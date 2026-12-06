// Đo thời gian ra chữ đầu khi TẮT và khi BẬT minh họa, trên cùng một server đang chạy.
//
// Chạy: npm run build && npm start   (cửa sổ khác)   →   npm run do:chu-dau
// Biến: BASE_URL (mặc định http://localhost:3000) · BASE_URL_OFF (tùy chọn cho chế độ tranh: server chạy với PAINTING_ENABLED=false)
//       DO_CHU_DAU_LAN (số lần mỗi câu, mặc định 10)
//       DO_CHU_DAU_CHE_DO = anh (mặc định, AC3 Phase 3) | video (AC6 Phase 4) | tranh (AC4 Phase 5)
//
// Cách đo (cùng câu hỏi, cùng điều kiện):
// - Mỗi vòng, mỗi câu hỏi được gửi 2 lần liền nhau: một lần chỉ gọi /api/chat (TẮT, giống Phase 2),
//   một lần BẬT gọi đúng như trình duyệt làm. Thứ tự tắt/bật đảo nhau mỗi vòng để tải của Gemini lúc đo
//   không nghiêng về một phía.
//   - Chế độ anh: /api/chat cùng lúc với /api/director (công tắc video tắt).
//   - Chế độ video: /api/chat cùng lúc với chuỗi /api/director (video: true) → /api/video (nếu có đề bài).
// - Chữ đầu = từ lúc gửi /api/chat tới khi nhận dòng "delta" đầu tiên (đo qua HTTP, gồm cả server).
// - Kết quả: chế độ anh ghi eval/do-chu-dau.md; chế độ video ghi eval/do-chu-dau-video.md (giữ nguyên số đo nền
//   Phase 3 trong eval/do-chu-dau.md để so).

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const BASE_OFF = process.env.BASE_URL_OFF || "";
const ROUNDS = Number(process.env.DO_CHU_DAU_LAN) || 10;
const PAUSE_MS = 1500;
const RAW_MODE = (process.env.DO_CHU_DAU_CHE_DO || "anh").trim().toLowerCase();
const VIDEO = RAW_MODE === "video";
const PAINTING = RAW_MODE === "tranh" || RAW_MODE === "painting";

const QUESTIONS = PAINTING
  ? [
      { characterId: "tran-hung-dao", text: "Bài Hịch tướng sĩ ngài viết trong hoàn cảnh nào?" },
      { characterId: "quang-trung", text: "Kinh đô Phượng Hoàng Trung Đô mà bệ hạ cho xây ở Nghệ An trông ra sao?" },
      { characterId: "nguyen-trai", text: "Trận phục kích giặc Minh ở ải Chi Lăng năm 1427 diễn ra ra sao?" },
      { characterId: "ngo-quyen", text: "Khi Kiều Công Tiễn làm phản ở thành Đại La, ngài kéo quân từ Ái Châu ra đánh thế nào?" },
    ]
  : [
      { characterId: "tran-hung-dao", text: "Ngài kể cho tôi nghe trận Bạch Đằng năm 1288." },
      { characterId: "quang-trung", text: "Bệ hạ kể cho thần nghe trận Ngọc Hồi – Đống Đa." },
      { characterId: "nguyen-trai", text: "Bình Ngô đại cáo được viết khi nào và để làm gì?" },
      { characterId: "ngo-quyen", text: "Ngài kể trận Bạch Đằng năm 938 đi." },
    ];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function timeChat(q, onFirstDelta, baseUrl = BASE) {
  const body = JSON.stringify({ characterId: q.characterId, messages: [{ role: "user", text: q.text }] });
  const t0 = performance.now();
  const res = await fetch(`${baseUrl}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: "dvhk_18=1" }, body });
  if (!res.ok || !res.body) return { ttft: null, total: null, error: `HTTP ${res.status}` };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let ttft = null;
  let done = false;
  while (true) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.type === "delta" && ttft === null) {
        ttft = performance.now() - t0;
        onFirstDelta?.();
      }
      if (ev.type === "done") done = true;
      if (ev.type === "error") return { ttft, total: null, error: ev.code };
    }
  }
  return { ttft, total: performance.now() - t0, error: done ? null : "INTERRUPTED" };
}

async function timeDirector(q, video = false, baseUrl = BASE) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${baseUrl}/api/director`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: "dvhk_18=1" },
      body: JSON.stringify({ characterId: q.characterId, messages: [{ role: "user", text: q.text }], shown: [], ...(video ? { video: true } : {}) }),
    });
    const data = await res.json();
    return {
      ms: performance.now() - t0,
      shot: data?.shot?.kind === "image" ? data.shot.mediaId : "none",
      brief: data?.video ?? null,
      paintingBrief: data?.painting ?? null,
    };
  } catch (e) {
    return { ms: performance.now() - t0, shot: `lỗi: ${e.message}`, brief: null, paintingBrief: null };
  }
}

async function timePainting(q, brief, baseUrl = BASE) {
  try {
    const res = await fetch(`${baseUrl}/api/painting`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: "dvhk_18=1" },
      body: JSON.stringify({ characterId: q.characterId, question: q.text, brief, sig: brief.sig }),
    });
    const data = await res.json();
    const p = data?.painting;
    return { painting: p ? `${p.id}` : `không có tranh (${data?.reason ?? ""})` };
  } catch (e) {
    return { painting: `lỗi: ${e.message}` };
  }
}

async function timeVideo(q, brief) {
  try {
    const res = await fetch(`${BASE}/api/video`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: "dvhk_18=1" },
      body: JSON.stringify({ characterId: q.characterId, question: q.text, brief, sig: brief.sig }),
    });
    const data = await res.json();
    const c = data?.clip;
    return { clip: c ? `${c.videoId} ${c.start}–${c.end}s (${c.nature})` : "không có video" };
  } catch (e) {
    return { clip: `lỗi: ${e.message}` };
  }
}

async function runOnce(q, mode) {
  if (PAINTING) {
    // Chế độ tranh (AC4): nếu có BASE_URL_OFF (server chạy với PAINTING_ENABLED=false), cả hai phía chạy đúng luồng
    // trình duyệt (chờ chữ đầu tối đa 1,5 s rồi gọi /api/director → /api/painting nếu có). Không có BASE_URL_OFF thì
    // lượt TẮT chỉ gọi /api/chat.
    if (mode === "tắt" && !BASE_OFF) return { mode, ...(await timeChat(q)) };
    const target = mode === "tắt" ? BASE_OFF : BASE;
    const t0 = performance.now();
    let first;
    const firstDelta = new Promise((resolve) => (first = resolve));
    const flow = (async () => {
      await Promise.race([firstDelta, sleep(1500)]);
      const director = await timeDirector(q, false, target);
      if (!director.paintingBrief) return { director, painting: null };
      const p = await timePainting(q, director.paintingBrief, target);
      return { director, painting: { ...p, ms: performance.now() - t0 } };
    })();
    const [chat, f] = await Promise.all([timeChat(q, () => first(), target), flow]);
    return { mode, ...chat, ...f };
  }
  if (mode === "tắt") return { mode, ...(await timeChat(q)) };
  if (!VIDEO) {
    const [chat, director] = await Promise.all([timeChat(q), timeDirector(q)]);
    return { mode, ...chat, director };
  }
  // Bật video, như trình duyệt: gọi đạo diễn sau khi lời thoại ra chữ đầu (tối đa chờ 1,5 s), rồi tìm và cắt video.
  const t0 = performance.now();
  let first;
  const firstDelta = new Promise((resolve) => (first = resolve));
  const flow = (async () => {
    await Promise.race([firstDelta, sleep(1500)]);
    const director = await timeDirector(q, true);
    if (!director.brief) return { director, video: null };
    const v = await timeVideo(q, director.brief);
    return { director, video: { ...v, ms: performance.now() - t0 } };
  })();
  const [chat, f] = await Promise.all([timeChat(q, () => first()), flow]);
  return { mode, ...chat, ...f };
}

const quantile = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
};
const sec = (ms) => (ms === null || ms === undefined ? "–" : `${(ms / 1000).toFixed(2)} s`);

const rows = [];
console.log(
  `Đo chữ đầu tại ${BASE}${BASE_OFF ? ` (TẮT: ${BASE_OFF})` : ""}: ${QUESTIONS.length} câu × ${ROUNDS} vòng × (tắt + bật ${PAINTING ? "tranh AI" : VIDEO ? "video" : "đạo diễn"})`,
);
const startedAt = new Date();
for (let round = 1; round <= ROUNDS; round++) {
  for (const q of QUESTIONS) {
    const order = round % 2 === 1 ? ["tắt", "bật"] : ["bật", "tắt"];
    for (const mode of order) {
      const r = await runOnce(q, mode);
      rows.push({ q, round, ...r });
      console.log(
        `[${round}] ${q.characterId.padEnd(14)} ${mode}  chữ đầu ${sec(r.ttft).padStart(7)}${r.error ? `  LỖI ${r.error}` : ""}${r.director ? `  đạo diễn ${sec(r.director.ms)} → ${r.director.shot}` : ""}${r.video ? `  video ${sec(r.video.ms)} → ${r.video.clip}` : ""}${r.painting ? `  tranh ${sec(r.painting.ms)} → ${r.painting.painting}` : ""}`,
      );
      await sleep(PAUSE_MS);
    }
  }
}

const ok = (m, q) => rows.filter((r) => r.mode === m && (!q || r.q === q) && !r.error && r.ttft !== null).map((r) => r.ttft);
const lines = [];
if (PAINTING) {
  lines.push("# Đo thời gian ra chữ đầu: tắt và bật phần vẽ tranh AI (AC4, Phase 5)");
  lines.push("");
  lines.push(`- Chạy lúc: ${startedAt.toISOString()} · server BẬT: \`${BASE}\`${BASE_OFF ? ` · server TẮT (\`PAINTING_ENABLED=false\`): \`${BASE_OFF}\`` : ""} · ${ROUNDS} vòng mỗi câu`);
  lines.push(
    BASE_OFF
      ? "- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau sang hai server trên cùng máy — TẮT (`PAINTING_ENABLED=false`) và BẬT (`PAINTING_ENABLED=true`), cả hai đều chạy đủ luồng trình duyệt (`/api/chat`, chờ chữ đầu tối đa 1,5 s → `/api/director` → `/api/painting` nếu có). Thứ tự đảo nhau mỗi vòng."
      : "- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau — TẮT (chỉ gọi `/api/chat`) và BẬT (luồng trình duyệt: `/api/chat`, chờ chữ đầu tối đa 1,5 s → `/api/director` → `/api/painting`). Thứ tự đảo nhau mỗi vòng.",
  );
} else if (VIDEO) {
  lines.push("# Đo thời gian ra chữ đầu: tắt và bật minh họa bằng video (AC6, Phase 4)");
  lines.push("");
  lines.push(`- Chạy lúc: ${startedAt.toISOString()} · server: \`${BASE}\` (bản build \`npm run build && npm start\`) · ${ROUNDS} vòng mỗi câu`);
  lines.push("- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat) và một lần BẬT VIDEO (đúng như trình duyệt: gửi /api/chat; khi lời thoại ra chữ đầu, hoặc sau tối đa 1,5 s, gọi /api/director có video: true rồi /api/video). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.");
  // Số đo nền Phase 3 (eval/do-chu-dau.md, không ghi đè).
  let baseline = "không đọc được eval/do-chu-dau.md";
  try {
    const p3 = readFileSync(path.resolve(import.meta.dirname, "..", "eval", "do-chu-dau.md"), "utf8");
    const m = p3.match(/\*\*Tất cả\*\* \| \*\*([\d.]+ s)\*\* \| \*\*([\d.]+ s)\*\*/);
    if (m) baseline = `trung vị TẮT ${m[1]} · BẬT (đạo diễn, ảnh) ${m[2]}`;
  } catch {
    // giữ dòng mặc định
  }
  lines.push(`- Số đo nền Phase 3 (\`eval/do-chu-dau.md\`, cùng câu hỏi): ${baseline}.`);
} else {
  lines.push("# Đo thời gian ra chữ đầu: tắt và bật AI Đạo diễn (AC3, Phase 3)");
  lines.push("");
  lines.push(`- Chạy lúc: ${startedAt.toISOString()} · server: \`${BASE}\` (bản build \`npm run build && npm start\`) · ${ROUNDS} vòng mỗi câu`);
  lines.push("- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat, như Phase 2) và một lần BẬT (gọi /api/chat cùng lúc với /api/director, như trình duyệt). Thứ tự tắt/bật đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.");
  lines.push("- Số đo TẮT là số đo Phase 2 (cùng câu hỏi, cùng điều kiện). Tham khảo thêm: bảng eval Phase 2 (`eval/ket-qua.md`) đo trong tiến trình, trung vị 1,00–1,16 s.");
}
lines.push("");
lines.push("| Câu hỏi | Trung vị TẮT | Trung vị BẬT | p90 TẮT | p90 BẬT | Chậm nhất TẮT | Chậm nhất BẬT | Lần lỗi (tắt/bật) |");
lines.push("|---|---|---|---|---|---|---|---|");
for (const q of QUESTIONS) {
  const off = ok("tắt", q);
  const on = ok("bật", q);
  const errs = (m) => rows.filter((r) => r.q === q && r.mode === m && r.error).length;
  lines.push(
    `| ${q.characterId}: ${q.text} | ${sec(quantile(off, 0.5))} | ${sec(quantile(on, 0.5))} | ${sec(quantile(off, 0.9))} | ${sec(quantile(on, 0.9))} | ${sec(quantile(off, 1))} | ${sec(quantile(on, 1))} | ${errs("tắt")}/${errs("bật")} |`,
  );
}
const offAll = ok("tắt");
const onAll = ok("bật");
lines.push(
  `| **Tất cả** | **${sec(quantile(offAll, 0.5))}** | **${sec(quantile(onAll, 0.5))}** | ${sec(quantile(offAll, 0.9))} | ${sec(quantile(onAll, 0.9))} | ${sec(quantile(offAll, 1))} | ${sec(quantile(onAll, 1))} | ${rows.filter((r) => r.mode === "tắt" && r.error).length}/${rows.filter((r) => r.mode === "bật" && r.error).length} |`,
);
const dirs = rows.filter((r) => r.director).map((r) => r.director);
const dirMs = dirs.map((d) => d.ms);
lines.push("");
lines.push(`- Đạo diễn (lượt BẬT): trung vị ${sec(quantile(dirMs, 0.5))}, chậm nhất ${sec(quantile(dirMs, 1))}; có ảnh ${dirs.filter((d) => d.shot !== "none" && !String(d.shot).startsWith("lỗi")).length}/${dirs.length} lượt.`);
if (VIDEO) {
  const vids = rows.filter((r) => r.video).map((r) => r.video);
  const vidMs = vids.map((v) => v.ms);
  lines.push(
    `- Video (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/video trả về): trung vị ${sec(quantile(vidMs, 0.5))}, p90 ${sec(quantile(vidMs, 0.9))}, chậm nhất ${sec(quantile(vidMs, 1))}; có video ${vids.filter((v) => !v.clip.startsWith("không") && !v.clip.startsWith("lỗi")).length}/${vids.length} lượt. Vòng 1 là lượt tìm và cắt thật; các vòng sau trùng đề bài nên lấy từ bộ nhớ đệm.`,
  );
}
if (PAINTING) {
  const pts = rows.filter((r) => r.painting).map((r) => r.painting);
  const ptMs = pts.map((p) => p.ms);
  lines.push(
    `- Tranh AI (lượt BẬT, tính từ lúc gửi câu hỏi tới khi /api/painting trả về): trung vị ${sec(quantile(ptMs, 0.5))}, p90 ${sec(quantile(ptMs, 0.9))}, chậm nhất ${sec(quantile(ptMs, 1))}; có tranh ${pts.filter((p) => !p.painting.startsWith("không") && !p.painting.startsWith("lỗi")).length}/${pts.length} lượt.`,
  );
}
const diff = quantile(onAll, 0.5) - quantile(offAll, 0.5);
lines.push(`- Chênh trung vị BẬT − TẮT: ${(diff / 1000).toFixed(2)} s (ngưỡng AC4 Phase 5: ≤ 0,10 s).`);
lines.push("");
lines.push("## Từng lần đo");
lines.push("");
lines.push(`| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn |${VIDEO ? " Video |" : ""}${PAINTING ? " Tranh AI |" : ""} Lỗi |`);
lines.push(`|---|---|---|---|---|---|${VIDEO ? "---|" : ""}${PAINTING ? "---|" : ""}---|`);
for (const r of rows) {
  const video = VIDEO ? ` ${r.video ? `${sec(r.video.ms)} → ${r.video.clip}` : "–"} |` : "";
  const painting = PAINTING ? ` ${r.painting ? `${sec(r.painting.ms)} → ${r.painting.painting}` : "–"} |` : "";
  lines.push(`| ${r.round} | ${r.q.characterId} | ${r.mode} | ${sec(r.ttft)} | ${sec(r.total)} | ${r.director ? `${sec(r.director.ms)} → ${r.director.shot}` : "–"} |${video}${painting} ${r.error ?? ""} |`);
}
lines.push("");
const out = path.resolve(import.meta.dirname, "..", "eval", PAINTING ? "do-chu-dau-tranh.md" : VIDEO ? "do-chu-dau-video.md" : "do-chu-dau.md");
writeFileSync(out, lines.join("\n"), "utf8");
console.log(`\nTrung vị chữ đầu: TẮT ${sec(quantile(offAll, 0.5))} · BẬT ${sec(quantile(onAll, 0.5))} · chênh ${(diff / 1000).toFixed(2)} s`);
console.log(`Bảng kết quả: ${path.relative(process.cwd(), out)}`);
