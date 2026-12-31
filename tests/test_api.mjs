/* Live /api/send contract checks that never send email or write rows.
   Invalid payloads are rejected before the registration claim/send step.
   Each POST consumes one durable rate-limit hit (12/min/IP), so the suite
   waits and retries once if it runs into a 429 from a previous run. */
import { createReport, emitReport, fetchWithTimeout, sleep, CLOUD_URL } from "./_lib.mjs";

const report = createReport();
const ENDPOINT = `${CLOUD_URL}/api/send`;

async function requestSend({ method = "POST", rawBody, payload, retryOn429 = true } = {}) {
  const init = { method, headers: {} };
  if (method !== "GET" && method !== "HEAD") {
    init.headers["Content-Type"] = "application/json";
    init.body = rawBody !== undefined ? rawBody : JSON.stringify(payload ?? {});
  }

  let out = await fetchWithTimeout(ENDPOINT, init, 30000);
  if (out.status === 429 && retryOn429) {
    const waitSeconds = Math.min(Math.max(Number(out.json?.retry_after) || 60, 1), 65);
    await sleep((waitSeconds + 1) * 1000);
    out = await fetchWithTimeout(ENDPOINT, init, 30000);
  }
  return out;
}

try {
  /* 1. Method guard */
  const getRes = await requestSend({ method: "GET" });
  report.check(
    "GET /api/send returns 405",
    getRes.status === 405 && getRes.json?.ok === false,
    `status=${getRes.status} body=${getRes.text.slice(0, 120)}`
  );
  report.check(
    "405 keeps Allow: POST",
    /post/i.test(getRes.headers.get("allow") || ""),
    `allow=${getRes.headers.get("allow") || "(missing)"}`
  );

  /* 2. Malformed JSON */
  const badJson = await requestSend({ rawBody: "{not-json" });
  report.check(
    "malformed JSON returns 400",
    badJson.status === 400 && badJson.json?.ok === false && /invalid request body/i.test(badJson.json?.error || ""),
    `status=${badJson.status} body=${badJson.text.slice(0, 140)}`
  );

  /* 3. Missing name */
  const noName = await requestSend({ payload: {} });
  report.check(
    "empty body returns 400 name error",
    noName.status === 400 && /name must be at least 2/i.test(noName.json?.error || ""),
    `status=${noName.status} body=${noName.text.slice(0, 140)}`
  );

  /* 4. Invalid email */
  const badEmail = await requestSend({
    payload: { name: "QA Tester", email: "not-an-email", phone: "", pageLink: "https://example.com/" },
  });
  report.check(
    "invalid email returns 400",
    badEmail.status === 400 && /valid email/i.test(badEmail.json?.error || ""),
    `status=${badEmail.status} body=${badEmail.text.slice(0, 140)}`
  );

  /* 5. Invalid phone */
  const badPhone = await requestSend({
    payload: { name: "QA Tester", email: "qa@example.com", phone: "12", pageLink: "https://example.com/" },
  });
  report.check(
    "invalid phone returns 400",
    badPhone.status === 400 && /phone must be/i.test(badPhone.json?.error || ""),
    `status=${badPhone.status} body=${badPhone.text.slice(0, 140)}`
  );

  /* 6. Missing page link */
  const noLink = await requestSend({
    payload: { name: "QA Tester", email: "qa@example.com", phone: "", pageLink: "" },
  });
  report.check(
    "missing pageLink returns 400",
    noLink.status === 400 && /no webpage link/i.test(noLink.json?.error || ""),
    `status=${noLink.status} body=${noLink.text.slice(0, 140)}`
  );

  /* 7. Non-http(s) page link */
  const badScheme = await requestSend({
    payload: {
      name: "QA Tester",
      email: "qa@example.com",
      phone: "",
      pageLink: "javascript:alert(1)",
    },
  });
  report.check(
    "non-http pageLink returns 400",
    badScheme.status === 400 && /http\(s\) url/i.test(badScheme.json?.error || ""),
    `status=${badScheme.status} body=${badScheme.text.slice(0, 140)}`
  );

  /* 8. Malformed URL without scheme */
  const notUrl = await requestSend({
    payload: { name: "QA Tester", email: "qa@example.com", phone: "", pageLink: "example.com/page" },
  });
  report.check(
    "malformed pageLink returns 400",
    notUrl.status === 400 && /not a valid url/i.test(notUrl.json?.error || ""),
    `status=${notUrl.status} body=${notUrl.text.slice(0, 140)}`
  );

  /* A 400 (not 500 "not configured") proves SMTP + Supabase env are wired
     and the function boots without leaking configuration details. */
  const allText = [getRes, badJson, noName, badEmail, badPhone, noLink, badScheme, notUrl]
    .map((r) => r.text)
    .join("\n");
  report.check(
    "no configuration/secret leaks in API errors",
    !/SMTP_(HOST|PORT|SECURE|USER|PASS)|SUPABASE_SERVICE|password|stack/i.test(allText),
    "error body exposed config-like text"
  );
  report.check(
    "no validation call hit 429 after wait",
    [badJson, noName, badEmail, badPhone, noLink, badScheme, notUrl].every((r) => r.status !== 429),
    "one or more validation calls stayed rate-limited"
  );
} catch (err) {
  report.check("API suite completed", false, err?.message || String(err));
}

emitReport(report);
