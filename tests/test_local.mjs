/* Offline integrity checks: byte-identical kiosk, encoding, syntax, secrets,
   version consistency, SMTP/Resend cleanup, details-page markers. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createReport, emitReport, ROOT } from "./_lib.mjs";

const report = createReport();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const readBuf = (rel) => fs.readFileSync(path.join(ROOT, rel));

try {
  /* ===== kiosk.html and index.html must stay byte-identical ===== */
  const kioskBuf = readBuf("kiosk.html");
  const indexBuf = readBuf("index.html");
  report.check(
    "kiosk index byte-identical",
    kioskBuf.equals(indexBuf),
    `kiosk=${kioskBuf.length}B index=${indexBuf.length}B`
  );

  /* ===== UTF-8 validity, mojibake, and Devanagari guard ===== */
  const utf8Files = [
    "index.html",
    "kiosk.html",
    "details.html",
    "kiosk.css",
    "app.js",
    "belle.js",
    "templates.js",
    "qr.js",
    "api/brain.js",
    "api/send.mjs",
    "api/supabase.mjs",
    "api/mailer.mjs",
  ];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const badUtf8 = [];
  for (const rel of utf8Files) {
    try {
      decoder.decode(readBuf(rel));
    } catch {
      badUtf8.push(rel);
    }
  }
  report.check("valid UTF-8 files", badUtf8.length === 0, badUtf8.join(", "));

  const clientFiles = ["index.html", "kiosk.html", "details.html", "app.js", "belle.js", "templates.js", "qr.js", "kiosk.css"];
  const mojibakeFiles = clientFiles.filter((rel) => /\u00C3|\u00E2\u20AC|\u00F0\u0178/.test(read(rel)));
  report.check("no garbled UTF-8 in client files", mojibakeFiles.length === 0, mojibakeFiles.join(", "));

  /* app.js keeps multilingual input-routing regexes (including Hindi detection);
     user-facing copy files and email code must stay free of Devanagari. */
  const devanagariFiles = [
    ...clientFiles.filter((rel) => rel !== "app.js"),
    "api/send.mjs",
    "api/mailer.mjs",
    "api/supabase.mjs",
  ].filter((rel) => /[\u0900-\u097F]/.test(read(rel)));
  report.check("no Devanagari in user-facing/email files", devanagariFiles.length === 0, devanagariFiles.join(", "));

  /* ===== JS / MJS syntax ===== */
  const syntaxFiles = [
    "api/brain.js",
    "api/send.mjs",
    "api/supabase.mjs",
    "api/mailer.mjs",
    "app.js",
    "belle.js",
    "templates.js",
    "qr.js",
  ];
  const syntaxFailures = [];
  for (const rel of syntaxFiles) {
    const r = spawnSync(process.execPath, ["--check", path.join(ROOT, rel)], {
      encoding: "utf8",
      timeout: 30000,
    });
    if (r.status !== 0) syntaxFailures.push(`${rel}: ${(r.stderr || "").trim().split("\n")[0]}`);
  }
  report.check("JS/MJS syntax valid", syntaxFailures.length === 0, syntaxFailures.join(" | "));

  /* ===== details.html inline scripts parse ===== */
  const detailsHtml = read("details.html");
  const scriptRe = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  const inlineErrors = [];
  let inlineCount = 0;
  let match;
  while ((match = scriptRe.exec(detailsHtml))) {
    const attrs = match[1] || "";
    const code = match[2] || "";
    if (/\bsrc\s*=/i.test(attrs) || !code.trim()) continue;
    inlineCount += 1;
    try {
      new vm.Script(code, { filename: `details.inline.${inlineCount}.js` });
    } catch (err) {
      inlineErrors.push(err.message);
    }
  }
  report.check("details inline JS parses", inlineCount >= 1 && inlineErrors.length === 0, inlineErrors.join(" | "));

  /* ===== details.html required flow + retry UI ===== */
  const detailsMarkers = [
    'id="detailsForm"',
    'id="submitBtn"',
    'id="successState"',
    'id="successFailedLine"',
    'id="warningBox"',
    'id="retryBtn"',
    "Try Sending Again",
    'fetch("/api/send"',
    'params.get("page")',
    "email_sent",
    'data.reason === "ALREADY_SENT"',
    "resetSubmitButton",
    "pageLink",
  ];
  const missingDetails = detailsMarkers.filter((m) => !detailsHtml.includes(m));
  report.check("details page markers present", missingDetails.length === 0, missingDetails.join(", "));

  /* ===== QR flow + OPEN FULL PAGE kept ===== */
  const appJs = read("app.js");
  const kioskHtml = read("kiosk.html");
  const templatesJs = read("templates.js");
  report.check(
    "QR points to details.html?page=<encoded>",
    /details\.html\?page="\s*\+\s*encodeURIComponent\(/.test(appJs) && appJs.includes("drawLiveQR(detailsUrl)"),
    "app.js QR URL pattern missing"
  );
  report.check(
    "OPEN FULL PAGE retained",
    kioskHtml.includes("openFullPage()") && /function\s+openFullPage\s*\(/.test(templatesJs),
    "openFullPage button/function missing"
  );

  /* ===== release version consistency (kiosk asset cache stays at v206) ===== */
  const releaseVer = detailsHtml.match(/v(\d+)\s+Details Page/)?.[1] || "";
  const versions = {
    "api/send.mjs": read("api/send.mjs").match(/v(\d+)\s*·\s*api\/send\.mjs/)?.[1] || "",
    "api/supabase.mjs": read("api/supabase.mjs").match(/v(\d+)\s*·\s*api\/supabase\.mjs/)?.[1] || "",
    "api/mailer.mjs": read("api/mailer.mjs").match(/v(\d+)\s*·\s*api\/mailer\.mjs/)?.[1] || "",
    "CLOUD_README.md": read("CLOUD_README.md").match(/Current version:\s*\*\*v(\d+)\*\*/)?.[1] || "",
    "docs/SUPABASE_SETUP.md": read("docs/SUPABASE_SETUP.md").match(/Cloud v(\d+)/)?.[1] || "",
    "docs/QUICK_SETUP_GUIDE.md": read("docs/QUICK_SETUP_GUIDE.md").match(/\(v(\d+)\)/)?.[1] || "",
    "supabase/migrations/001_create_tables.sql": read("supabase/migrations/001_create_tables.sql").match(/v(\d+)\s*·/)?.[1] || "",
    "supabase/migrations/003_smtp_state.sql": read("supabase/migrations/003_smtp_state.sql").match(/v(\d+)\s*·/)?.[1] || "",
  };
  const versionMismatches = Object.entries(versions)
    .filter(([, v]) => v !== releaseVer || !v)
    .map(([f, v]) => `${f}=v${v || "?"}`);
  report.check("release version consistent", Boolean(releaseVer) && versionMismatches.length === 0, `release=v${releaseVer} ${versionMismatches.join(" ")}`);
  const assetVersions = [...new Set([...kioskHtml.matchAll(/\?v=(\d+)/g)].map((m) => m[1]))];
  report.check("kiosk asset version consistent", assetVersions.length === 1, `kiosk asset v=${assetVersions.join(",")}`);

  /* ===== vercel config ===== */
  let vercel = null;
  try {
    vercel = JSON.parse(read("vercel.json"));
  } catch {
    vercel = null;
  }
  const sendDuration = Number(vercel?.functions?.["api/send.mjs"]?.maxDuration || 0);
  const brainDuration = Number(vercel?.functions?.["api/brain.js"]?.maxDuration || 0);
  report.check("vercel api/send maxDuration >= 60", sendDuration >= 60, `maxDuration=${sendDuration}`);
  report.check("vercel api/brain maxDuration kept", brainDuration === 120, `maxDuration=${brainDuration}`);

  /* ===== package dependencies ===== */
  let pkg = null;
  try {
    pkg = JSON.parse(read("package.json"));
  } catch {
    pkg = null;
  }
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  report.check("nodemailer dependency present", /^\^?10\./.test(String(deps.nodemailer || "")) || Boolean(deps.nodemailer), String(deps.nodemailer));
  report.check("no Resend dependency", !Object.keys(deps).some((k) => /resend/i.test(k)), Object.keys(deps).join(", "));

  /* ===== tracked files: secrets + .env + old Resend usage ===== */
  const ls = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "buffer", timeout: 30000 });
  const tracked = ls.status === 0 ? ls.stdout.toString("utf8").split("\0").filter(Boolean) : [];
  report.check("git file list available", tracked.length > 0, "git ls-files failed");

  const binaryExt = /\.(png|jpe?g|webp|gif|ico|wav|mp3|ogg|mp4|zip|pdf|woff2?|ttf|otf)$/i;
  const trackedEnv = tracked.filter((rel) => {
    const norm = rel.split("\\").join("/");
    return /(^|\/)\.env($|\.)/.test(norm) && !/(^|\/)\.env\.example$/.test(norm);
  });
  report.check("no .env tracked", trackedEnv.length === 0, trackedEnv.join(", "));

  const secretHits = [];
  const resendHits = [];
  for (const rel of tracked) {
    const norm = rel.split("\\").join("/");
    if (binaryExt.test(norm) || norm.startsWith("node_modules/")) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    } catch {
      continue;
    }
    if (text.includes("\0")) continue;

    if (/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(text)) {
      secretHits.push(`${norm} (JWT)`);
    }
    if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(text)) secretHits.push(`${norm} (sb_secret)`);
    if (/\bre_[A-Za-z0-9]{16,}\b/.test(text)) secretHits.push(`${norm} (resend key)`);

    const isRuntime =
      norm.startsWith("api/") ||
      norm.startsWith("supabase/migrations/") ||
      [
        "app.js",
        "details.html",
        "kiosk.html",
        "index.html",
        "package.json",
        "vercel.json",
        "kiosk.css",
        "belle.js",
        "templates.js",
        "qr.js",
      ].includes(norm);
    if (
      isRuntime &&
      /resend/i.test(text) &&
      norm !== "supabase/migrations/003_smtp_state.sql"
    ) {
      resendHits.push(norm);
    }
  }
  report.check("no live secret patterns in tracked files", secretHits.length === 0, secretHits.join(", "));
  report.check(
    "no old Resend usage outside migration 003",
    resendHits.length === 0,
    resendHits.join(", ")
  );
} catch (err) {
  report.check("local suite completed", false, err?.message || String(err));
}

emitReport(report);
