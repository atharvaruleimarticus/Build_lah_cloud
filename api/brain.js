/* BUILD LAH! cloud — one Vercel function.
   The browser never sees the SEA-LION API key. It calls this same-origin proxy,
   which forwards to https://api.sea-lion.ai/v1/chat/completions.
   Free tier: 10 requests/minute per user, POC only — not for production. */
const SEA = "https://api.sea-lion.ai/v1/chat/completions";
/* Trial key only exposes the 27B instruct model — 70B returns 403. */
const ALLOWED = new Set(["aisingapore/Qwen-SEA-LION-v4.5-27B-IT"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

function send(res, status, obj) {
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(obj));
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method === "GET") {
    send(res, 200, {
      ok: true,
      models: Array.from(ALLOWED),
      note: "SEA-LION free API — 10 requests/minute, POC only",
    });
    return;
  }
  if (req.method !== "POST") {
    send(res, 405, { error: "GET or POST only" });
    return;
  }
  const key = process.env.SEA_LION_API_KEY;
  if (!key) {
    send(res, 500, { error: "SEA_LION_API_KEY not set in Vercel env" });
    return;
  }
  try {
    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    body = body || {};
    if (!ALLOWED.has(body.model)) {
      send(res, 400, { error: "model not allowed" });
      return;
    }
    if (!Array.isArray(body.messages) || !body.messages.length) {
      send(res, 400, { error: "messages required" });
      return;
    }
    const upstream = {
      model: body.model,
      messages: body.messages.slice(0, 4),
      response_format: { type: "json_object" },
      temperature: typeof body.temperature === "number" ? body.temperature : 0.6,
      /* Callers send chat_template_kwargs: {enable_thinking:false}; the 27B
         thinking model otherwise spends the token budget on reasoning_content. */
      max_tokens: Math.min(2500, Math.max(512, Number(body.max_tokens) || 2000)),
    };
    /* Pass through the documented SEA-LION switches so the browser can ask for
       a short, non-thinking JSON reply. Only plain objects are forwarded. */
    if (body.chat_template_kwargs && typeof body.chat_template_kwargs === "object" && !Array.isArray(body.chat_template_kwargs))
      upstream.chat_template_kwargs = body.chat_template_kwargs;
    if (body.cache && typeof body.cache === "object" && !Array.isArray(body.cache))
      upstream.cache = body.cache;
    const r = await fetch(SEA, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify(upstream),
    });
    const text = await r.text();
    if (!r.ok) {
      send(res, r.status, { error: "upstream " + r.status, detail: text.slice(0, 300) });
      return;
    }
    send(res, 200, JSON.parse(text));
  } catch (err) {
    send(res, 500, { error: String((err && err.message) || err) });
  }
}
