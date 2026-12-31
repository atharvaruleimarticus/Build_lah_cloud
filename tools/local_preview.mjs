#!/usr/bin/env node
/* BUILD LAH! Cloud — local static preview server (zero dependencies).
   Serves the frontend files from the project folder so the kiosk can be
   previewed at http://localhost:8080/kiosk.html without installing anything.

   What it does NOT do: run the serverless APIs. /api/brain (SEA-LION proxy)
   and /api/send (registration email) only exist under Vercel. In this preview
   the kiosk automatically uses its built-in deterministic page builder, and
   email registration is unavailable. For the full app locally use:
       npm install
       copy .env.example .env.local   (fill in your own values)
       npx vercel dev

   Usage:
       node tools/local_preview.mjs [port]
*/

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
/* Only the frontend files at the root and the voice pack are public. Source
   docs, tests, tools, SQL, env files and local keys are never served. */
const PUBLIC_DIRS = new Set(["voice"]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
};

function sendText(res, status, text) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(text);
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return sendText(res, 405, "Method not allowed");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (_) {
    return sendText(res, 400, "Bad request");
  }

  if (pathname === "/" || pathname === "") pathname = "/kiosk.html";

  if (pathname.startsWith("/api/")) {
    res.writeHead(503, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    return res.end(
      JSON.stringify({
        ok: false,
        error:
          "Static preview only — API functions are not running. Use the live site or run `npx vercel dev` for AI and email.",
      }),
    );
  }

  const rel = pathname.replace(/^\/+/, "");
  const segments = rel.split(/[\\/]+/).filter(Boolean);
  const filePath = path.resolve(ROOT, rel);
  const insideRoot = filePath === ROOT || filePath.startsWith(ROOT + path.sep);
  const hasHiddenSegment = segments.some((segment) => segment.startsWith("."));
  const privateFolder = segments.length > 1 && !PUBLIC_DIRS.has(segments[0]);

  if (!insideRoot || hasHiddenSegment || privateFolder) {
    return sendText(res, 404, "Not found");
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      return sendText(res, 404, "Not found");
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": stat.size,
      "Cache-Control": "no-store",
    });
    if (req.method === "HEAD") return res.end();
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) sendText(res, 500, "Could not read file");
      else res.destroy();
    });
    stream.pipe(res);
  });
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Try: node tools/local_preview.mjs ${PORT + 1}`);
  } else {
    console.error("Preview server error:", err && err.message ? err.message : err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log("BUILD LAH! Cloud — local static preview");
  console.log(`Open: http://${HOST}:${PORT}/kiosk.html`);
  console.log("Note: UI preview only. AI copy uses the built-in fallback and email sending is disabled.");
  console.log("For the full app locally (AI + email), use: npx vercel dev");
  console.log("Press Ctrl+C to stop.");
});
