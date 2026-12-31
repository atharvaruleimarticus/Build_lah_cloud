/* Shared helpers for the BUILD LAH! cloud QA pipeline (tests/*.mjs). */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CLOUD_URL = (process.env.CLOUD_URL || "https://build-lah-cloud.vercel.app").replace(
  /\/+$/,
  ""
);
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createReport() {
  const failed = [];
  let total = 0;
  let passed = 0;

  return {
    check(name, ok, detail = "") {
      total += 1;
      if (ok) {
        passed += 1;
      } else {
        failed.push({ name, detail: String(detail ?? "").slice(0, 500) });
      }
    },
    result() {
      return { total, passed, failed };
    },
  };
}

export function emitReport(report) {
  const result = report.result();
  console.log(JSON.stringify(result));
  process.exitCode = result.failed.length ? 1 : 0;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { res, status: res.status, ok: res.ok, text, json, headers: res.headers };
}

/* ===== Supabase CLI bridge (uses the logged-in CLI, no DB password needed) ===== */

let cachedCliJs = null;

export function locateSupabaseCli() {
  if (cachedCliJs) return cachedCliJs;

  const candidates = [];
  if (process.env.SUPABASE_CLI_JS) candidates.push(process.env.SUPABASE_CLI_JS);
  candidates.push(path.join(ROOT, "node_modules", "supabase", "dist", "supabase.js"));
  if (process.env.APPDATA) {
    candidates.push(
      path.join(process.env.APPDATA, "npm", "node_modules", "supabase", "dist", "supabase.js")
    );
  }
  candidates.push(
    "/usr/local/lib/node_modules/supabase/dist/supabase.js",
    "/usr/lib/node_modules/supabase/dist/supabase.js"
  );

  for (const candidate of candidates) {
    try {
      if (candidate && fs.existsSync(candidate)) {
        cachedCliJs = candidate;
        return cachedCliJs;
      }
    } catch {
      /* try next */
    }
  }
  return null;
}

export function runSupabase(args, timeoutMs = 60000) {
  const cli = locateSupabaseCli();
  if (!cli) {
    return {
      ok: false,
      status: null,
      stdout: "",
      stderr:
        "Supabase CLI not found. Install it (`npm i -g supabase`) or set SUPABASE_CLI_JS to supabase/dist/supabase.js.",
    };
  }

  const r = spawnSync(process.execPath, [cli, ...args], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });

  return {
    ok: r.status === 0,
    status: r.status,
    stdout: r.stdout || "",
    stderr: r.stderr || "",
    error: r.error ? String(r.error.message || r.error) : "",
  };
}

export function parseJsonObject(text) {
  const start = String(text || "").indexOf("{");
  const end = String(text || "").lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in CLI output");
  return JSON.parse(String(text).slice(start, end + 1));
}

export function parseJsonArray(text) {
  const start = String(text || "").indexOf("[");
  const end = String(text || "").lastIndexOf("]");
  if (start < 0 || end <= start) throw new Error("No JSON array in CLI output");
  return JSON.parse(String(text).slice(start, end + 1));
}

export function supabaseSql(sql, { write = false, timeoutMs = 60000 } = {}) {
  const args = ["db", "query", "--remote"];
  args.push(write ? "--yes" : "--read-only");
  args.push(sql);

  const r = runSupabase(args, timeoutMs);
  let parsed = null;
  let parseError = "";
  try {
    parsed = parseJsonObject(r.stdout);
  } catch (err) {
    parseError = err.message;
  }

  if (!r.ok) {
    const detail =
      parsed?.error?.message ||
      (r.stderr || "").trim().split("\n").slice(-1)[0] ||
      parseError ||
      "db query failed";
    return { ok: false, rows: [], error: detail };
  }
  if (!parsed) {
    return { ok: false, rows: [], error: parseError || "empty CLI output" };
  }
  if (parsed._tag === "Error" || parsed.error) {
    return { ok: false, rows: [], error: parsed.error?.message || "db query returned an error" };
  }
  return { ok: true, rows: parsed.rows || [] };
}

export function getSupabaseKeys() {
  const r = runSupabase(["projects", "api-keys", "--output", "json"]);
  if (!r.ok) {
    return { ok: false, error: (r.stderr || r.stdout || "api-keys failed").trim().slice(0, 300) };
  }
  try {
    return { ok: true, keys: parseJsonArray(r.stdout) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export function pickAnonKey(keys) {
  return (
    keys.find((k) => k.type === "publishable")?.api_key ||
    keys.find((k) => k.type === "legacy" && k.name === "anon")?.api_key ||
    null
  );
}

export function pickServiceKey(keys) {
  return (
    keys.find((k) => k.type === "legacy" && k.name === "service_role")?.api_key ||
    keys.find((k) => k.type === "secret")?.api_key ||
    null
  );
}

export function getSupabaseUrl() {
  if (process.env.SUPABASE_URL) return process.env.SUPABASE_URL.replace(/\/+$/, "");
  try {
    const ref = fs.readFileSync(path.join(ROOT, "supabase", ".temp", "project-ref"), "utf8").trim();
    if (/^[a-z0-9]+$/i.test(ref)) return `https://${ref}.supabase.co`;
  } catch {
    /* fall through */
  }
  return null;
}

export function escapeSqlString(value) {
  return String(value).replace(/'/g, "''");
}
