/**
 * BUILD LAH! cloud — consolidated QA / regression pipeline (v208).
 *
 * Suites:
 *   SITE        deployed landing/kiosk/details pages, clean UTF-8, QR flow
 *   BRAIN       /api/brain health + server-side key configured
 *   LOCAL       offline static checks: byte-identical kiosk, syntax, secrets,
 *               no Resend, version consistency, details markers
 *   STATE       offline state-machine tests (fake Supabase): claim/retry/dedupe,
 *               concurrency, daily cap, rate limit RPC + fallback
 *   API         live /api/send method + validation contract (no email sent)
 *   DETAILS_UI  headless Chrome details.html retry/success/error states (mocked API)
 *   SECURITY    Supabase RLS/grants/schema via CLI + REST, anon denial, RPC limiter
 *   MAILER      SMTP config checks + real Ethereal test send
 *   EMAIL       opt-in live send + Supabase row + duplicate 409 (TEST_EMAIL_TO=...)
 *   UNIT        in-repo kiosk harness (live chat checks)
 *   CORPUS      500-prompt Singapore corpus
 *   AUDIO       voice pack validation
 *   MODEL       live SEA-LION smoke test (only suite retried once)
 *
 * Run all:    node tests/run_cloud.mjs
 * Quick:      set SUITES=LOCAL,STATE,API,SECURITY,MAILER,DETAILS_UI && node tests/run_cloud.mjs
 * Live email: set TEST_EMAIL_TO=you@example.com && node tests/run_cloud.mjs
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL_BASE = (process.env.CLOUD_URL || "https://build-lah-cloud.vercel.app").replace(/\/+$/, "");
const SKIP_UNIT = process.env.SKIP_UNIT === "1";
/* Optional suite filter (SITE/BRAIN always run). */
const SUITES = (process.env.SUITES || "")
  .split(",")
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);
const want = (name) => SUITES.length === 0 || SUITES.includes(name);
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

let VER = "0";
try {
  const verRes = await fetch(`${URL_BASE}/kiosk.html`);
  const verHtml = await verRes.text();
  VER = verHtml.match(/kiosk\.css\?v=(\d+)/)?.[1] || "0";
} catch {
  VER = "0";
}

function push(name, status, detail) {
  results.push({ name, status, detail });
  console.log(`${status.padEnd(7)} ${name.padEnd(12)} ${detail}`);
}

async function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, (r) => {
      let b = "";
      r.on("data", (c) => (b += c));
      r.on("end", () => {
        try { res(JSON.parse(b)); } catch (e) { rej(e); }
      });
    }).on("error", rej);
  });
}

async function checkSite() {
  try {
    const failures = [];
    const garbled = /\u00C3|\u00E2\u20AC|\u00F0\u0178/;

    const r = await fetch(`${URL_BASE}/`);
    const html = await r.text();
    if (!r.ok) failures.push(`landing HTTP ${r.status}`);
    if (garbled.test(html)) failures.push("garbled UTF-8 in landing HTML");
    if (!/charset\s*=\s*["']?UTF-8/i.test(html)) failures.push("no UTF-8 meta charset");

    const [kioskRes, indexRes] = await Promise.all([
      fetch(`${URL_BASE}/kiosk.html`),
      fetch(`${URL_BASE}/index.html`),
    ]);
    const [kioskBuf, indexBuf] = await Promise.all([
      Buffer.from(await kioskRes.arrayBuffer()),
      Buffer.from(await indexRes.arrayBuffer()),
    ]);
    if (!kioskRes.ok || !indexRes.ok) failures.push(`kiosk/index HTTP ${kioskRes.status}/${indexRes.status}`);
    if (!kioskBuf.equals(indexBuf)) failures.push("deployed kiosk.html != index.html");

    const detailsRes = await fetch(
      `${URL_BASE}/details.html?page=${encodeURIComponent("https://example.com/qa-page")}`
    );
    const detailsHtml = await detailsRes.text();
    if (!detailsRes.ok) failures.push(`details HTTP ${detailsRes.status}`);
    if (garbled.test(detailsHtml)) failures.push("garbled UTF-8 in details HTML");
    for (const marker of ['id="detailsForm"', 'id="retryBtn"', "Try Sending Again", 'fetch("/api/send"', 'params.get("page")']) {
      if (!detailsHtml.includes(marker)) failures.push(`details missing ${marker}`);
    }

    const appRes = await fetch(`${URL_BASE}/app.js`);
    const appJs = await appRes.text();
    if (!appRes.ok) failures.push(`app.js HTTP ${appRes.status}`);
    if (!/details\.html\?page="\s*\+\s*encodeURIComponent\(/.test(appJs) || !appJs.includes("drawLiveQR(detailsUrl)")) {
      failures.push("QR does not target details.html?page=<encoded>");
    }

    if (failures.length) push("SITE", "FAIL", failures.join("; "));
    else push("SITE", "PASS", `v${VER}, clean UTF-8, kiosk/index identical, details + QR flow ok`);
  } catch (e) {
    push("SITE", "FAIL", e.message);
  }
}

async function checkBrainHealth() {
  try {
    const r = await fetch(`${URL_BASE}/api/brain`);
    const j = await r.json();
    if (!r.ok || !j.ok || !Array.isArray(j.models) || !j.models.length)
      return push("BRAIN", "FAIL", `HTTP ${r.status} ${j.error || ""}`);
    push("BRAIN", "PASS", `${j.models.length} model(s), key configured on server`);
  } catch (e) { push("BRAIN", "FAIL", e.message); }
}

/* The harness is a test-only page and is intentionally not deployed. Serve it
   locally from the repo, proxying /api/* to the live deployment so the live
   chat checks still exercise the deployed SEA-LION function. */
async function startHarnessServer() {
  const blocked = /(^|[\\/])(node_modules|tests|tools|docs|supabase|Extra|Final Submission)([\\/]|$)/i;
  const mime = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".png": "image/png", ".wav": "audio/wav", ".mp3": "audio/mpeg",
    ".txt": "text/plain; charset=utf-8",
  };
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://127.0.0.1");
      if (u.pathname.startsWith("/api/")) {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const headers = {};
        if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];
        if (req.headers["accept"]) headers["accept"] = req.headers["accept"];
        const upstream = await fetch(URL_BASE + u.pathname + u.search, {
          method: req.method,
          headers,
          body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
        });
        res.writeHead(upstream.status, { "content-type": upstream.headers.get("content-type") || "application/json" });
        res.end(Buffer.from(await upstream.arrayBuffer()));
        return;
      }
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html";
      if (rel.split(/[\\/]/).some((part) => part.startsWith(".")) || blocked.test(rel)) {
        res.writeHead(404); res.end("not found"); return;
      }
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT + path.sep)) { res.writeHead(404); res.end("not found"); return; }
      const data = fs.readFileSync(full);
      res.writeHead(200, { "content-type": mime[path.extname(full).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404); res.end("not found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return server;
}

async function runUnit() {
  const profile = path.join(process.env.TEMP || "/tmp", "bls-cloud-" + Date.now());
  const port = 9800 + Math.floor(Math.random() * 200);
  let harnessServer = null;
  const child = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--remote-debugging-port=" + port,
    "--user-data-dir=" + profile, "--window-size=1500,1000",
    "--force-device-scale-factor=1", "about:blank",
  ], { stdio: "ignore" });
  try {
    harnessServer = await startHarnessServer();
    const harnessBase = `http://127.0.0.1:${harnessServer.address().port}`;
    let list = null;
    for (let i = 0; i < 60 && !list; i++) {
      await sleep(250);
      try { list = await getJSON(`http://127.0.0.1:${port}/json/list`); } catch {}
    }
    if (!list) throw new Error("Chrome DevTools did not start");
    const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const my = ++id;
      pending.set(my, { resolve, reject });
      ws.send(JSON.stringify({ id: my, method, params }));
    });
    await send("Runtime.enable");
    await send("Page.navigate", { url: `${harnessBase}/_test_harness.html?v=${VER}` });
    let title = "";
    for (let i = 0; i < 240; i++) {
      await sleep(1000);
      const r = await send("Runtime.evaluate", { expression: "document.title", returnByValue: true });
      title = (r.result && r.result.value) || "";
      if (/^HARNESS (ALL PASS|\d+ FAIL)$/.test(title)) break;
    }
    ws.close();
    push("UNIT", title === "HARNESS ALL PASS" ? "PASS" : /FAIL/.test(title) ? "FAIL" : "TIMEOUT", title || "no title");
  } catch (e) {
    push("UNIT", "FAIL", e.message);
  } finally {
    try { child.kill(); } catch {}
    try { if (harnessServer) harnessServer.close(); } catch {}
  }
}

function runSuite(name, script, retry = false, envOverrides = {}) {
  const run = () => spawnSync(process.execPath, [path.join(ROOT, script)], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 5 * 60 * 1000,
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      KIOSK_URL: URL_BASE,
      CLOUD_URL: URL_BASE,
      ...envOverrides,
    },
  });
  const parse = (x) => {
    const text = ((x.stdout || "") + (x.stderr || "")).trim();
    try {
      const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      return { parsed: j, detail: `${j.passed}/${j.total}` + (j.failed?.length ? ` — ${j.failed.slice(0, 2).map((f) => `${f.name}: ${f.detail}`).join(" | ")}` : "") };
    } catch {
      return { parsed: null, detail: text.split("\n").slice(-1)[0] || `exit ${x.status}` };
    }
  };
  let r = run();
  if (retry && r.status !== 0) r = run();
  const { parsed, detail } = parse(r);
  const failedNames = parsed?.failed?.length
    ? ` [${parsed.failed.map((f) => f.name).join(", ")}]`
    : "";
  push(name, r.status === 0 ? "PASS" : "FAIL", `${detail.split(" — ")[0]}${failedNames}`);
  if (r.status !== 0) {
    if (!parsed && detail) console.log(`        detail: ${detail.slice(0, 300)}`);
    if (parsed?.failed?.length) {
      for (const f of parsed.failed) {
        console.log(`        ${f.name}: ${String(f.detail || "").slice(0, 240)}`);
      }
    }
  }
}

await checkSite();
await checkBrainHealth();

if (want("LOCAL")) runSuite("LOCAL", "tests/test_local.mjs", false);
else push("LOCAL", "SKIP", "not selected in SUITES");

if (want("STATE")) runSuite("STATE", "tests/test_state_machine.mjs", false);
else push("STATE", "SKIP", "not selected in SUITES");

if (want("API")) runSuite("API", "tests/test_api.mjs", false);
else push("API", "SKIP", "not selected in SUITES");

if (want("DETAILS_UI")) runSuite("DETAILS_UI", "tests/test_details_ui.mjs", false);
else push("DETAILS_UI", "SKIP", "not selected in SUITES");

if (want("SECURITY")) runSuite("SECURITY", "tests/test_security.mjs", false);
else push("SECURITY", "SKIP", "not selected in SUITES");

if (want("MAILER")) runSuite("MAILER", "tests/test_mailer.mjs", true);
else push("MAILER", "SKIP", "not selected in SUITES");

if (!want("EMAIL")) push("EMAIL", "SKIP", "not selected in SUITES");
else if (!process.env.TEST_EMAIL_TO) push("EMAIL", "SKIP", "set TEST_EMAIL_TO=... to run live send E2E");
else runSuite("EMAIL", "tests/test_email_e2e.mjs", false);

if (!want("UNIT")) push("UNIT", "SKIP", "not selected in SUITES");
else if (SKIP_UNIT) push("UNIT", "SKIP", "run locally with a static server (harness has live-chat checks)");
else await runUnit();

if (want("CORPUS")) runSuite("CORPUS", "tools/test_topic_corpus.mjs", false);
else push("CORPUS", "SKIP", "not selected in SUITES");
if (want("AUDIO")) runSuite("AUDIO", "tools/validate_voice_pack.mjs", false);
else push("AUDIO", "SKIP", "not selected in SUITES");
if (want("MODEL")) runSuite("MODEL", "tools/model_smoke_test.mjs", true);
else push("MODEL", "SKIP", "not selected in SUITES");

const failed = results.filter((r) => r.status === "FAIL" || r.status === "TIMEOUT");
console.log(`cache version: v${VER}`);
console.log(failed.length ? `RESULT: ${failed.length} SUITE(S) FAILED` : "RESULT: ALL CLOUD SUITES PASS");
process.exitCode = failed.length ? 1 : 0;
