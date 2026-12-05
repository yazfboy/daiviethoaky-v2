import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const OUT = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
const FF = "C:/Program Files/Mozilla Firefox/firefox.exe";
const PORT = 9333;
const profile = mkdtempSync(path.join(tmpdir(), "ffprof-"));
const ff = spawn(FF, ["--headless", "--no-remote", "--profile", profile, `--remote-debugging-port=${PORT}`], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 60; i++) {
  try {
    ws = new WebSocket(`ws://127.0.0.1:${PORT}/session`);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    break;
  } catch { ws = null; await sleep(500); }
}
if (!ws) throw new Error("không kết nối được Firefox");
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.type === "error" ? p.rej(new Error(`${m.error}: ${m.message}`)) : p.res(m.result); } };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });

process.on("exit", () => ff.kill());
process.on("uncaughtException", (e) => { console.error(e.message); ff.kill(); process.exit(1); });
const s = await send("session.new", { capabilities: {} });
console.log("Firefox", s.capabilities.browserVersion);
const { context } = await send("browsingContext.create", { type: "tab" });
const evalJs = async (expression) => { const r = await send("script.evaluate", { expression, target: { context }, awaitPromise: true }); if (r.type === "exception") console.log("JS lỗi:", JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result; };
const val = (r) => r?.value;
const shot = async (name) => { const r = await send("browsingContext.captureScreenshot", { context }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, "base64")); };
const type = async (text) => {
  const actions = [];
  for (const ch of text) {
    if (ch === "\n") actions.push({ type: "keyDown", value: "\uE008" }, { type: "keyDown", value: "\uE007" }, { type: "keyUp", value: "\uE007" }, { type: "keyUp", value: "\uE008" });
    else actions.push({ type: "keyDown", value: ch }, { type: "keyUp", value: ch });
  }
  await send("input.performActions", { context, actions: [{ type: "key", id: "kb", actions }] });
};
const measure = async (label) => {
  const r = val(await evalJs(`(() => { const el = document.getElementById("chat-input"); const cs = getComputedStyle(el); return JSON.stringify({ h: el.offsetHeight, scrollH: el.scrollHeight, clientH: el.clientHeight, overflowY: cs.overflowY, len: el.value.length, top: el.scrollTop, caret: el.selectionStart, lines: el.value.split(String.fromCharCode(10)).length }); })()`));
  console.log(label.padEnd(34), r);
  return JSON.parse(r);
};

const results = {};
if (process.argv[2] === "fallback") {
  await send("script.addPreloadScript", { functionDeclaration: `() => {
    const orig = CSS.supports.bind(CSS);
    CSS.supports = (...a) => (String(a[0]).includes("field-sizing") ? false : orig(...a));
    document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".autogrow{field-sizing:fixed !important}"; document.head.append(st); });
  }`, contexts: [context] });
  console.log("GIẢ LẬP trình duyệt không hỗ trợ field-sizing");
}
for (const [vw, vh] of [[1280, 800], [375, 812]]) {
  await send("browsingContext.setViewport", { context, viewport: { width: vw, height: vh } });
  await send("browsingContext.navigate", { context, url: "http://localhost:3000/", wait: "complete" });
  await evalJs(`document.cookie = "dvhk_18=1; path=/; max-age=3600"; localStorage.clear(); "ok"`);
  await send("browsingContext.navigate", { context, url: "http://localhost:3000/tro-chuyen/nguyen-trai", wait: "complete" });
  await sleep(1500);
  console.log(`\n== khung ${vw}x${vh} · field-sizing:`, val(await evalJs(`String(CSS.supports("field-sizing", "content"))`)));
  await evalJs(`document.getElementById("chat-input").focus(); "ok"`);
  const r = {};
  r.empty = await measure("trống");
  await type("Thưa tiên sinh");
  r.short = await measure("1 dòng ngắn");
  await type(", lão phu muốn hỏi về những năm tháng tiên sinh theo nghĩa quân Lam Sơn, bày mưu đánh thành");
  r.wrap = await measure("chữ dài tự xuống dòng");
  await type("\nDòng thứ hai\nDòng thứ ba");
  r.shiftEnter = await measure("thêm 2 dòng bằng Shift+Enter");
  await shot(`ff-${vw}-giua.png`);
  await type("\nBốn\nNăm\nSáu\nBảy\nTám\nChín\nMười");
  r.many = await measure("nhiều dòng (vượt mức trần)");
  await sleep(500);
  console.log("tự cuộn sau 0,5 giây (không cuộn tay):", val(await evalJs(`(() => { const el = document.getElementById("chat-input"); return el.scrollTop + " / tối đa " + (el.scrollHeight - el.clientHeight); })()`)));
  await type("X");
  console.log("gõ thêm 1 chữ:", val(await evalJs(`String(document.getElementById("chat-input").scrollTop)`)));
  await sleep(400);
  await shot(`ff-${vw}-tran.png`);
  // Xóa hết: Ctrl+A rồi Backspace.
  await send("input.performActions", { context, actions: [{ type: "key", id: "kb", actions: [
    { type: "keyDown", value: "\uE009" }, { type: "keyDown", value: "a" }, { type: "keyUp", value: "a" }, { type: "keyUp", value: "\uE009" },
    { type: "keyDown", value: "\uE003" }, { type: "keyUp", value: "\uE003" } ] }] });
  r.cleared = await measure("xóa hết");
  await shot(`ff-${vw}-xoa.png`);
  results[vw] = r;
}
writeFileSync(path.join(OUT, "ff-ketqua.json"), JSON.stringify(results, null, 2));
await send("session.end", {}).catch(() => {});
ws.close(); ff.kill();
