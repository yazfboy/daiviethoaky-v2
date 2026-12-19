// Đo thời gian ra chữ đầu khi TẮT và khi BẬT minh họa, trên cùng một server đang chạy.
//
// Chạy: npm run build && npm start   (cửa sổ khác)   →   npm run do:chu-dau
// Biến: BASE_URL (mặc định http://localhost:3000)
//       BASE_URL_OFF (tùy chọn). Chế độ tranh: server chạy với PAINTING_ENABLED=false. Chế độ anh: server chạy bản cũ
//       để so với bản mới trong cùng một lần đo (AC9 Phase 8), cả hai chạy đủ luồng trình duyệt.
//       DO_CHU_DAU_LAN (số lần mỗi câu, mặc định 10)
//       DO_CHU_DAU_CHE_DO = anh (mặc định, AC3 Phase 3) | tranh (AC4 Phase 5). Chế độ video (Phase 4) đã gỡ ở Phase 8.
//       TEST_LOGIN_SECRET (Phase 12, đọc từ .env): API phải đăng nhập, script lấy phiên qua POST /api/auth/thu (route này
//       chỉ chạy ở máy, bản trên Render luôn trả 404). Cookie gửi kèm gồm cả dvhk_18=1 để đo được bản cũ (trước Phase 12).
//
// Cách đo (cùng câu hỏi, cùng điều kiện):
// - Mỗi vòng, mỗi câu hỏi được gửi 2 lần liền nhau: một lần chỉ gọi /api/chat (TẮT, giống Phase 2),
//   một lần BẬT gọi đúng như trình duyệt làm. Thứ tự tắt/bật đảo nhau mỗi vòng để tải của Gemini lúc đo
//   không nghiêng về một phía.
//   - Chế độ anh: /api/chat cùng lúc với /api/director.
// - Chữ đầu = từ lúc gửi /api/chat tới khi nhận dòng "delta" đầu tiên (đo qua HTTP, gồm cả server).
// - Kết quả: chế độ anh ghi eval/do-chu-dau.md; chế độ tranh ghi eval/do-chu-dau-tranh.md; so hai bản ghi
//   eval/do-chu-dau-hai-ban.md.

import { writeFileSync } from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const BASE_OFF = process.env.BASE_URL_OFF || "";
const ROUNDS = Number(process.env.DO_CHU_DAU_LAN) || 10;
const PAUSE_MS = 1500;
const RAW_MODE = (process.env.DO_CHU_DAU_CHE_DO || "anh").trim().toLowerCase();
const PAINTING = RAW_MODE === "tranh" || RAW_MODE === "painting";
/** So bản cũ (BASE_URL_OFF) với bản mới (BASE_URL). */
const COMPARE = !PAINTING && BASE_OFF !== "";
const OFF = COMPARE ? "bản cũ" : "TẮT";
const ON = COMPARE ? "bản mới" : "BẬT";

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

/** Phase 12: lấy cookie phiên đăng nhập dành cho đo kiểm từ một server (bản cũ không có route này thì bỏ qua). */
async function testLogin(baseUrl) {
  const secret = process.env.TEST_LOGIN_SECRET?.trim();
  if (!secret) return "";
  try {
    const res = await fetch(`${baseUrl}/api/auth/thu`, { method: "POST", headers: { "x-test-login": secret, "Content-Type": "application/json" }, body: "{}" });
    if (!res.ok) return "";
    return (await res.json()).cookie ?? "";
  } catch {
    return "";
  }
}
const COOKIES = new Map();
for (const url of new Set([BASE, BASE_OFF].filter(Boolean))) COOKIES.set(url, ["dvhk_18=1", await testLogin(url)].filter(Boolean).join("; "));
if (!COOKIES.get(BASE).includes("dvhk_phien=")) {
  console.warn("Chưa lấy được phiên đo kiểm từ BASE_URL (thiếu TEST_LOGIN_SECRET trong .env?): bản Phase 12 sẽ trả 401.");
}
const cookieFor = (baseUrl) => COOKIES.get(baseUrl) ?? "dvhk_18=1";

async function timeChat(q, onFirstDelta, baseUrl = BASE) {
  const body = JSON.stringify({ characterId: q.characterId, messages: [{ role: "user", text: q.text }] });
  const t0 = performance.now();
  const res = await fetch(`${baseUrl}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookieFor(baseUrl) }, body });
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

async function timeDirector(q, baseUrl = BASE) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${baseUrl}/api/director`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieFor(baseUrl) },
      body: JSON.stringify({ characterId: q.characterId, messages: [{ role: "user", text: q.text }], shown: [] }),
    });
    const data = await res.json();
    return {
      ms: performance.now() - t0,
      shot: data?.shot?.kind === "image" ? data.shot.mediaId : data?.shot?.kind === "sa-ban" ? `sa bàn ${data.shot.battle}/${data.shot.stage}` : "none",
      paintingBrief: data?.painting ?? null,
    };
  } catch (e) {
    return { ms: performance.now() - t0, shot: `lỗi: ${e.message}`, paintingBrief: null };
  }
}

async function timePainting(q, brief, baseUrl = BASE) {
  try {
    const res = await fetch(`${baseUrl}/api/painting`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieFor(baseUrl) },
      body: JSON.stringify({ characterId: q.characterId, question: q.text, brief, sig: brief.sig }),
    });
    const data = await res.json();
    const p = data?.painting;
    return { painting: p ? `${p.id}` : `không có tranh (${data?.reason ?? ""})` };
  } catch (e) {
    return { painting: `lỗi: ${e.message}` };
  }
}

/** Luồng trình duyệt: gửi /api/chat, chờ chữ đầu tối đa 1,5 s rồi gọi /api/director, /api/painting (chế độ tranh, nếu có đề bài). */
async function browserFlow(q, target) {
  const t0 = performance.now();
  let first;
  const firstDelta = new Promise((resolve) => (first = resolve));
  const flow = (async () => {
    await Promise.race([firstDelta, sleep(1500)]);
    const director = await timeDirector(q, target);
    if (!PAINTING || !director.paintingBrief) return { director, painting: null };
    const p = await timePainting(q, director.paintingBrief, target);
    return { director, painting: { ...p, ms: performance.now() - t0 } };
  })();
  const [chat, f] = await Promise.all([timeChat(q, () => first(), target), flow]);
  return { ...chat, ...f };
}

async function runOnce(q, mode) {
  if (mode === "tắt" && !BASE_OFF) return { mode, ...(await timeChat(q)) };
  if (PAINTING || COMPARE) return { mode, ...(await browserFlow(q, mode === "tắt" ? BASE_OFF : BASE)) };
  const [chat, director] = await Promise.all([timeChat(q), timeDirector(q)]);
  return { mode, ...chat, director };
}

const quantile = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
};
const sec = (ms) => (ms === null || ms === undefined ? "–" : `${(ms / 1000).toFixed(2)} s`);

const rows = [];
console.log(
  `Đo chữ đầu tại ${BASE}${BASE_OFF ? ` (${OFF}: ${BASE_OFF})` : ""}: ${QUESTIONS.length} câu × ${ROUNDS} vòng × (${COMPARE ? "bản cũ + bản mới" : `tắt + bật ${PAINTING ? "tranh AI" : "đạo diễn"}`})`,
);
const startedAt = new Date();
for (let round = 1; round <= ROUNDS; round++) {
  for (const q of QUESTIONS) {
    const order = round % 2 === 1 ? ["tắt", "bật"] : ["bật", "tắt"];
    for (const mode of order) {
      const r = await runOnce(q, mode);
      rows.push({ q, round, ...r });
      console.log(
        `[${round}] ${q.characterId.padEnd(14)} ${mode === "tắt" ? OFF : ON}  chữ đầu ${sec(r.ttft).padStart(7)}${r.error ? `  LỖI ${r.error}` : ""}${r.director ? `  đạo diễn ${sec(r.director.ms)} → ${r.director.shot}` : ""}${r.painting ? `  tranh ${sec(r.painting.ms)} → ${r.painting.painting}` : ""}`,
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
} else if (COMPARE) {
  lines.push("# Đo thời gian ra chữ đầu: bản cũ và bản mới, cùng một lần đo (AC9, Phase 8)");
  lines.push("");
  lines.push(`- Chạy lúc: ${startedAt.toISOString()} · bản mới: \`${BASE}\` · bản cũ: \`${BASE_OFF}\` (cả hai là bản build production, cùng máy, cùng khóa Gemini) · ${ROUNDS} vòng mỗi câu`);
  lines.push("- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần tới bản cũ, một lần tới bản mới, cả hai chạy đủ luồng trình duyệt (`/api/chat`, chờ chữ đầu tối đa 1,5 s rồi gọi `/api/director`). Thứ tự đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi `/api/chat` tới khi nhận dòng delta đầu tiên, đo qua HTTP.");
} else {
  lines.push("# Đo thời gian ra chữ đầu: tắt và bật AI Đạo diễn (AC3, Phase 3)");
  lines.push("");
  lines.push(`- Chạy lúc: ${startedAt.toISOString()} · server: \`${BASE}\` (bản build \`npm run build && npm start\`) · ${ROUNDS} vòng mỗi câu`);
  lines.push("- Cách đo: mỗi vòng gửi mỗi câu hai lần liền nhau, một lần TẮT (chỉ gọi /api/chat, như Phase 2) và một lần BẬT (gọi /api/chat cùng lúc với /api/director, như trình duyệt). Thứ tự tắt/bật đảo nhau mỗi vòng. Chữ đầu tính từ lúc gửi /api/chat tới khi nhận dòng delta đầu tiên, đo qua HTTP.");
  lines.push("- Số đo TẮT là số đo Phase 2 (cùng câu hỏi, cùng điều kiện). Tham khảo thêm: bảng eval Phase 2 (`eval/ket-qua.md`) đo trong tiến trình, trung vị 1,00–1,16 s.");
}
lines.push("");
lines.push(`| Câu hỏi | Trung vị ${OFF} | Trung vị ${ON} | p90 ${OFF} | p90 ${ON} | Chậm nhất ${OFF} | Chậm nhất ${ON} | Lần lỗi (${COMPARE ? "cũ/mới" : "tắt/bật"}) |`);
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
lines.push("");
for (const m of COMPARE ? ["tắt", "bật"] : ["bật"]) {
  const dirs = rows.filter((r) => r.mode === m && r.director).map((r) => r.director);
  const dirMs = dirs.map((d) => d.ms);
  const has = (test) => dirs.filter((d) => test(String(d.shot))).length;
  lines.push(
    `- Đạo diễn (${m === "tắt" ? OFF : ON}): trung vị ${sec(quantile(dirMs, 0.5))}, p90 ${sec(quantile(dirMs, 0.9))}, chậm nhất ${sec(quantile(dirMs, 1))}; ${dirs.length} lượt: ${has((x) => x.startsWith("sa bàn"))} sa bàn, ${has((x) => x !== "none" && !x.startsWith("lỗi") && !x.startsWith("sa bàn"))} ảnh.`,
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
lines.push(`- Chênh trung vị ${ON} − ${OFF}: ${(diff / 1000).toFixed(2)} s (ngưỡng ${COMPARE ? "AC9 Phase 8" : "AC4 Phase 5"}: ≤ 0,10 s).`);
lines.push("");
lines.push("## Từng lần đo");
lines.push("");
lines.push(`| Vòng | Nhân vật | Chế độ | Chữ đầu | Cả lời đáp | Đạo diễn |${PAINTING ? " Tranh AI |" : ""} Lỗi |`);
lines.push(`|---|---|---|---|---|---|${PAINTING ? "---|" : ""}---|`);
for (const r of rows) {
  const painting = PAINTING ? ` ${r.painting ? `${sec(r.painting.ms)} → ${r.painting.painting}` : "–"} |` : "";
  lines.push(`| ${r.round} | ${r.q.characterId} | ${COMPARE ? (r.mode === "tắt" ? OFF : ON) : r.mode} | ${sec(r.ttft)} | ${sec(r.total)} | ${r.director ? `${sec(r.director.ms)} → ${r.director.shot}` : "–"} |${painting} ${r.error ?? ""} |`);
}
lines.push("");
const out = path.resolve(import.meta.dirname, "..", "eval", PAINTING ? "do-chu-dau-tranh.md" : COMPARE ? "do-chu-dau-hai-ban.md" : "do-chu-dau.md");
writeFileSync(out, lines.join("\n"), "utf8");
console.log(`\nTrung vị chữ đầu: ${OFF} ${sec(quantile(offAll, 0.5))} · ${ON} ${sec(quantile(onAll, 0.5))} · chênh ${(diff / 1000).toFixed(2)} s`);
console.log(`Bảng kết quả: ${path.relative(process.cwd(), out)}`);
