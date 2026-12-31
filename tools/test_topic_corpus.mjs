/**
 * Run the 500-prompt Singapore corpus against the kiosk router in headless Chrome.
 * Checks: scope guard stays quiet, route is business, template matches taxonomy.
 * Run: node tools/test_topic_corpus.mjs
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/* Chrome is auto-detected across Windows, macOS and Linux; CHROME_PATH overrides. */
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p)) || CHROME_CANDIDATES[0];
const BASE = process.env.KIOSK_URL || "https://build-lah-cloud.vercel.app";
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "data/topic_corpus.json"), "utf8"));
const kiosk = fs.readFileSync(path.join(ROOT, "kiosk.html"), "utf8");
const VER = (kiosk.match(/kiosk\.css\?v=(\d+)/) || [])[1] || "0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const expr = `(() => {
  const cases = ${JSON.stringify(corpus.prompts.map(p => [p.id, p.text, p.template]))};
  const fails = [];
  for (const [id, text, tpl] of cases) {
    const guard = scopeGuard(text);
    const p = parseIntent(text);
    if (guard || p.route !== "business" || p.template !== tpl)
      fails.push({ id, text, expected: tpl, got: p.template, route: p.route, guard: guard ? guard.slice(0, 40) : null });
  }
  return JSON.stringify({ total: cases.length, passed: cases.length - fails.length, failed: fails.slice(0, 60), failCount: fails.length });
})()`;

const profile = path.join(process.env.TEMP || "/tmp", "bls-corpus-" + Date.now());
const port = 9600 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--hide-scrollbars", "--remote-debugging-port=" + port, "--user-data-dir=" + profile,
  "--window-size=1500,1000", "--force-device-scale-factor=1", "about:blank",
], { stdio: "ignore" });

function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, (r) => { let b = ""; r.on("data", c => b += c); r.on("end", () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on("error", rej);
  });
}

try {
  let list = null;
  for (let i = 0; i < 60 && !list; i++) { await sleep(250); try { list = await getJSON(`http://127.0.0.1:${port}/json/list`); } catch {} }
  if (!list) throw new Error("Chrome DevTools did not start");
  const page = list.find(t => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const my = ++id; pending.set(my, { resolve, reject }); ws.send(JSON.stringify({ id: my, method, params })); });
  await send("Runtime.enable");
  await send("Page.navigate", { url: `${BASE}/kiosk.html?v=${VER}` });
  /* Poll for readiness instead of a fixed sleep — slow CPUs need longer. */
  let ready = false;
  for (let i = 0; i < 40 && !ready; i++) {
    await sleep(250);
    const p = await send("Runtime.evaluate", { expression: "typeof scopeGuard === 'function' && typeof parseIntent === 'function'", returnByValue: true });
    ready = !!(p.result && p.result.value);
  }
  if (!ready) throw new Error("kiosk globals not ready");
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (!r.result || r.result.value === undefined) console.error("EVAL FAILED", JSON.stringify(r.exceptionDetails || r).slice(0, 800));
  const out = JSON.parse(r.result.value);
  out.cacheVersion = VER;
  console.log(JSON.stringify(out, null, 2));
  ws.close();
  process.exitCode = out.failCount ? 1 : 0;
} catch (e) {
  console.error("CORPUS ERROR", e.message);
  process.exitCode = 1;
} finally {
  try { child.kill(); } catch {}
}
