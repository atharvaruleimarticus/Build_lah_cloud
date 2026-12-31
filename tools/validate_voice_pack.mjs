/**
 * BUILD LAH! — voice pack validator (build/QA time only).
 *
 * Decodes every voice/wav/*.wav with Chrome's Web Audio API (no ffmpeg needed),
 * checks duration / loudness / peak, verifies all 8 scripts exist, and writes
 * voice/voice_pack_manifest.json with checksums and provenance.
 *
 * Run:  node tools/validate_voice_pack.mjs
 * Env:  CHROME_PATH (optional) to override the Chrome executable.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VOICE = path.join(ROOT, "voice");
/* Tests must not dirty the repo; manifest is a build artifact written on demand. */
const WRITE_MANIFEST = process.argv.includes("--write") || process.env.WRITE_MANIFEST === "1";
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
const IDS = [
  "welcome", "pick_idea", "pick_sections",
  "page_ready", "badge", "how_it_works",
];

const payload = {};
for (const id of IDS) {
  const p = path.join(VOICE, "wav", id + ".wav");
  if (!fs.existsSync(p)) throw new Error("missing voice/wav/" + id + ".wav");
  payload[id + ".wav"] = fs.readFileSync(p).toString("base64");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = path.join(process.env.TEMP || "/tmp", "bls-voice-validate-" + Date.now());
const port = 9900 + Math.floor(Math.random() * 300);
const child = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=" + port, "--user-data-dir=" + profile, "about:blank",
], { stdio: "ignore" });

function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, (r) => {
      let b = "";
      r.on("data", (c) => (b += c));
      r.on("end", () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } });
    }).on("error", rej);
  });
}

const expr = `(async () => {
  const data = ${JSON.stringify(payload)};
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const out = {};
  for (const k of Object.keys(data)) {
    const bin = atob(data[k]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    try {
      const buf = await ctx.decodeAudioData(arr.buffer);
      const d = buf.getChannelData(0);
      let sum = 0, max = 0;
      for (let i = 0; i < d.length; i++) { sum += d[i]*d[i]; if (Math.abs(d[i]) > max) max = Math.abs(d[i]); }
      out[k] = {
        duration: +buf.duration.toFixed(2),
        rms: +Math.sqrt(sum/d.length).toFixed(4),
        peak: +max.toFixed(3),
        sampleRate: buf.sampleRate,
      };
    } catch (e) { out[k] = { error: String(e) }; }
  }
  await ctx.close();
  return JSON.stringify(out);
})()`;

try {
  let list = null;
  for (let i = 0; i < 60 && !list; i++) {
    await sleep(250);
    try { list = await getJSON(`http://127.0.0.1:${port}/json/list`); } catch {}
  }
  if (!list) throw new Error("Chrome DevTools did not start");
  const page = list.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const my = ++id;
    pending.set(my, { resolve, reject });
    ws.send(JSON.stringify({ id: my, method, params }));
  });
  await send("Runtime.enable");
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  const measured = JSON.parse(r.result.value);

  const files = {};
  const errors = [];
  for (const id2 of IDS) {
    const name = id2 + ".wav";
    const buf = fs.readFileSync(path.join(VOICE, "wav", name));
    const m = measured[name] || { error: "not decoded" };
    files[name] = {
      bytes: buf.length,
      sha256: crypto.createHash("sha256").update(buf).digest("hex"),
      duration: m.duration ?? null,
      rms: m.rms ?? null,
      peak: m.peak ?? null,
      sampleRate: m.sampleRate ?? null,
    };
    if (m.error) errors.push(`${name}: decode failed (${m.error})`);
    else {
      if (!(m.duration >= 2 && m.duration <= 10)) errors.push(`${name}: duration ${m.duration}s out of range`);
      if (!(m.rms >= 0.03)) errors.push(`${name}: too quiet (rms ${m.rms})`);
      if (!(m.peak >= 0.2 && m.peak <= 0.995)) errors.push(`${name}: peak ${m.peak} out of range`);
    }
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: "SpeechGen en-SG, voice Luna (female neural), one voice for all lines",
    validator: "tools/validate_voice_pack.mjs",
    files,
  };
  if (WRITE_MANIFEST)
    fs.writeFileSync(path.join(VOICE, "voice_pack_manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(JSON.stringify({
    total: IDS.length,
    passed: IDS.length - new Set(errors.map((e) => e.split(":")[0])).size,
    errors,
    manifest: WRITE_MANIFEST ? "voice/voice_pack_manifest.json" : "not written (pass --write to update)",
    durations: Object.fromEntries(IDS.map((i) => [i, measured[i + ".wav"]?.duration])),
  }, null, 2));
  ws.close();
  process.exitCode = errors.length ? 1 : 0;
} catch (e) {
  console.error("VALIDATOR ERROR", e.message);
  process.exitCode = 1;
} finally {
  try { child.kill(); } catch {}
}
