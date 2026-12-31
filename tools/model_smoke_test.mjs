/**
 * BUILD LAH! — live SEA-LION API smoke test (QA only, never run by kiosk).
 *
 * Uses the EXACT system prompt from app.js, calls the same primary + backup
 * models, and checks every supported language for:
 *   - parseable JSON with the required business keys
 *   - English copy (no Devanagari, no CJK in the model's own copy)
 *   - no invented prices/promos when the visitor gave none
 *
 * Run:  node tools/model_smoke_test.mjs
 */
import fs from "node:fs";

const APP = new URL("../app.js", import.meta.url);
const src = fs.readFileSync(APP, "utf8");
const m = src.match(/const SYS =\s*([\s\S]*?);\s*\/\* One hosted 27B/);
if (!m) throw new Error("Could not extract SYS from app.js");
const SYS = Function("return (" + m[1] + ")")();
const API = (process.env.KIOSK_URL || "https://build-lah-cloud.vercel.app") + "/api/brain";
const PRIMARY = "aisingapore/Qwen-SEA-LION-v4.5-27B-IT";
const BACKUP = PRIMARY; /* trial key exposes only the 27B model */

const CASES = [
  ["en", "I run a thrift store called Vivek's store"],
  ["singlish", "I sell laksa lah, called Mama Laksa"],
  ["ms", "Saya ada kedai makan di Geylang, nama kedai Mama Laksa"],
  ["zh", "我想开一家服装店，店名是 Shiok Street"],
  ["ta", "எனக்கு ஒரு கடை உள்ளது, கடை பெயர் விவேக் ஸ்டோர்"],
  ["id", "Saya punya toko baju, nama toko Fresh Finds"],
  ["fil", "Mayroon akong tindahan, pangalan ng tindahan Shiok Street"],
  ["th", "ฉันมีร้านอาหาร ชื่อร้าน Mama Laksa"],
  ["vi", "Tôi có cửa hàng quần áo, tên cửa hàng Fresh Finds"],
  ["my", "ကျွန်တော်ဆိုင်ရှိတယ်၊ ဆိုင်နာမည် Kopi Corner"],
];

const BAD = /[\u0900-\u097F]/; /* Devanagari must never appear in kiosk copy */
const CJK = /[\u4e00-\u9fff\u0e00-\u0e7f\u1000-\u109f]/; /* model copy must be English */

async function call(model, text) {
  /* Free key allows 10 requests/minute. Wait out a 429 instead of failing. */
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          model,
          temperature: 0.6,
          max_tokens: 2000,
          response_format: { type: "json_object" },
          chat_template_kwargs: { enable_thinking: false },
          cache: { "no-cache": true },
          messages: [
            { role: "system", content: SYS },
            { role: "user", content: text },
          ],
        }),
      });
      if (r.status === 429) {
        const wait = Math.min(60, Number(r.headers.get("retry-after")) || 20) * 1000;
        await new Promise((res) => setTimeout(res, wait));
        continue;
      }
      if (!r.ok) throw new Error("HTTP " + r.status);
      const body = await r.json();
      const raw = body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
      if (typeof raw !== "string") throw new Error("no choices[0].message.content");
      return JSON.parse(raw.replace(/```json|```/g, "").trim());
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("rate limited after retries");
}

function check(obj) {
  const errs = [];
  const warns = [];
  if (!obj || typeof obj !== "object") return { errs: ["not an object"], warns };
  if (obj.kind !== "business" && obj.kind !== "other") errs.push("bad kind: " + obj.kind);
  if (obj.kind === "business") {
    /* The app fills headline/reviewline/tagline deterministically when the model
       omits them (cleanHead/cleanQuote + tagline fallback), so only warn here. */
    for (const k of ["template", "style", "layout", "logo", "motif"])
      if (obj[k] === undefined || obj[k] === null || obj[k] === "") errs.push("missing " + k);
    /* The app fills business_type/headline/reviewline/tagline deterministically,
       so the model omitting them must not fail the smoke test. */
    for (const k of ["business_type", "headline", "reviewline", "tagline"])
      if (!obj[k]) warns.push("model omitted " + k + " (app fills it)");
    for (const k of ["tagline", "reviewline", "headline", "business_type"]) {
      const v = String(obj[k] || "");
      if (BAD.test(v)) errs.push("Devanagari in " + k);
      if (CJK.test(v)) errs.push("non-English script in " + k);
    }
    if (obj.promo) errs.push("invented promo: " + obj.promo);
    if (Array.isArray(obj.items) && obj.items.some(i => i && i.price)) errs.push("invented price");
  }
  return { errs, warns };
}

const report = [];
for (const [lang, text] of CASES) {
  const attempts = lang === "en" || lang === "ms" || lang === "ta" ? [PRIMARY, BACKUP] : [PRIMARY];
  for (const model of attempts) {
    const t0 = Date.now();
    let used = model, outcome;
    try {
      const obj = await call(model, text);
      const res = check(obj);
      outcome = { kind: obj.kind, template: obj.template, errs: res.errs, warns: res.warns };
    } catch (e) {
      outcome = { errs: ["THROW: " + e.message] };
      /* Mirrors askBrain(): one hosted model is retried once on a transient error. */
      if (model === PRIMARY) {
        used = BACKUP;
        try {
          const obj = await call(BACKUP, text);
          const res = check(obj);
          outcome = { kind: obj.kind, template: obj.template, errs: res.errs, warns: res.warns, fallback: true };
        } catch (e2) {
          outcome = { errs: ["PRIMARY: " + e.message + " | BACKUP: " + e2.message] };
        }
      }
    }
    report.push({ lang, model: used === PRIMARY ? "PRIMARY" : "BACKUP", ms: Date.now() - t0, ...outcome });
  }
}
const failed = report.filter(r => r.errs.length);
console.log(JSON.stringify({
  total: report.length,
  passed: report.length - failed.length,
  failed,
  sample: report.slice(0, 4),
}, null, 2));
process.exit(failed.length ? 1 : 0);
