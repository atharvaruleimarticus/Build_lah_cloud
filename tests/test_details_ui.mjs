/* Browser-level checks for details.html using headless Chrome.
   /api/send is mocked in the page so no real email or Supabase row is created.
   Verifies: skip animation, page param, client validation, retryable partial
   state, retry keeps values, success state, 409 inline email error, 500 alert. */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createReport, emitReport, CLOUD_URL, sleep } from "./_lib.mjs";

const report = createReport();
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
const PAGE_LINK = "https://vercel-publish-seven.vercel.app/api/p/qa-mock-page";

const MOCK_SCRIPT = `(() => {
  window.__calls = [];
  window.__alerts = [];
  window.__queue = [];
  window.alert = function (message) { window.__alerts.push(String(message)); };
  const nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("/api/send") !== -1) {
      let parsedBody = null;
      try { parsedBody = init && init.body ? JSON.parse(init.body) : null; } catch (_) { parsedBody = null; }
      window.__calls.push({
        url: url,
        method: (init && init.method) || "GET",
        body: parsedBody,
      });
      const next = window.__queue.shift() || {
        status: 500,
        body: { ok: false, error: "No mock response queued" },
      };
      return new Response(JSON.stringify(next.body), {
        status: next.status,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (!nativeFetch) throw new Error("fetch unavailable");
    return nativeFetch(input, init);
  };
})();`;

let child = null;
let ws = null;
let profile = "";
let port = 0;
let msgId = 0;
const pending = new Map();

async function connectCdp() {
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = Array.isArray(list) ? list.find((t) => t.type === "page") : null;
      if (page?.webSocketDebuggerUrl) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.onopen = resolve;
          ws.onerror = () => reject(new Error("CDP websocket error"));
        });
        ws.onmessage = (ev) => {
          const msg = JSON.parse(ev.data);
          if (!msg.id || !pending.has(msg.id)) return;
          const p = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
          else p.resolve(msg.result);
        };
        return;
      }
    } catch {
      /* Chrome not ready yet */
    }
  }
  throw new Error("Chrome DevTools did not start");
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const out = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (out.exceptionDetails) {
    throw new Error(out.exceptionDetails.text || "page evaluation error");
  }
  return out.result ? out.result.value : undefined;
}

async function waitFor(expression, timeoutMs = 12000, label = expression) {
  const started = Date.now();
  let last = undefined;
  while (Date.now() - started < timeoutMs) {
    try {
      last = await evaluate(expression);
      if (last) return last;
    } catch {
      /* page navigating */
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${label} (last=${JSON.stringify(last)})`);
}

async function openDetails(tag) {
  const url = `${CLOUD_URL}/details.html?page=${encodeURIComponent(PAGE_LINK)}&qa=${tag}-${Date.now()}`;
  await send("Page.navigate", { url });
  await waitFor(
    `document.readyState === "complete" && typeof window.__queue !== "undefined" && !!document.getElementById("skipBtn")`,
    20000,
    "details page load"
  );
  await evaluate(`document.getElementById("skipBtn").click()`);
  await waitFor(
    `document.getElementById("formPhase").classList.contains("visible")`,
    5000,
    "form phase visible"
  );
}

async function fillForm(name, email, phone) {
  await evaluate(`(() => {
    const values = ${JSON.stringify({ name, email, phone })};
    const set = (id, value) => {
      const el = document.getElementById(id);
      el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set("fullName", values.name);
    set("email", values.email);
    set("phone", values.phone);
  })()`);
}

async function queueResponses(responses) {
  await evaluate(`window.__queue = ${JSON.stringify(responses)}; window.__calls = []; window.__alerts = []; true`);
}

async function submitForm() {
  await evaluate(`(() => {
    const form = document.getElementById("detailsForm");
    if (form.requestSubmit) form.requestSubmit();
    else form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    return true;
  })()`);
}

async function run() {
  if (!fs.existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}`);
  profile = path.join(os.tmpdir(), "bls-details-ui-" + Date.now());
  port = 9700 + Math.floor(Math.random() * 150);

  child = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--remote-debugging-port=" + port,
      "--user-data-dir=" + profile,
      "--window-size=1200,900",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  await connectCdp();
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: MOCK_SCRIPT });

  /* ===== Scenario A: partial failure -> Try Sending Again -> success ===== */
  await openDetails("partial");
  report.check(
    "page param shown on form",
    (await evaluate(`document.getElementById("pageLinkText").textContent`)) === PAGE_LINK,
    await evaluate(`document.getElementById("pageLinkText").textContent`)
  );
  await fillForm("QA Tester", "qa@example.com", "");
  await queueResponses([
    {
      status: 200,
      body: {
        ok: true,
        email_sent: false,
        retryable: true,
        message: "Your details were saved, but the email could not be sent. Please try again.",
        id: 901,
      },
    },
    {
      status: 200,
      body: { ok: true, email_sent: true, message: "Registration successful and email sent.", id: 901 },
    },
  ]);
  await submitForm();
  await waitFor(`document.getElementById("successState").classList.contains("show")`, 10000, "partial success state");

  const partial = await evaluate(`(() => {
    const retry = document.getElementById("retryBtn");
    return {
      title: document.getElementById("successTitle").textContent,
      retryVisible: retry.style.display !== "none",
      warningVisible: document.getElementById("warningBox").style.display !== "none",
      warning: document.getElementById("warningBox").textContent,
      sentLineDisplay: document.getElementById("successSentLine").style.display,
      failedEmail: document.getElementById("failedEmail").textContent,
      calls: window.__calls.length,
      body: window.__calls[0] ? window.__calls[0].body : null,
    };
  })()`);
  report.check(
    "partial failure shows retry UI",
    partial.title === "Details Saved — Email Not Sent Yet" &&
      partial.retryVisible &&
      partial.warningVisible &&
      partial.sentLineDisplay === "none" &&
      partial.failedEmail === "qa@example.com" &&
      partial.warning.includes("email could not be sent"),
    JSON.stringify(partial).slice(0, 300)
  );
  report.check(
    "request body carries page link and form values",
    partial.calls === 1 &&
      partial.body?.name === "QA Tester" &&
      partial.body?.email === "qa@example.com" &&
      partial.body?.phone === "" &&
      partial.body?.pageLink === PAGE_LINK,
    JSON.stringify(partial.body)
  );

  await evaluate(`document.getElementById("retryBtn").click(); true`);
  const afterRetryClick = await evaluate(`(() => ({
    successHidden: !document.getElementById("successState").classList.contains("show"),
    formVisible: document.getElementById("detailsForm").style.display !== "none",
    name: document.getElementById("fullName").value,
    email: document.getElementById("email").value,
    phone: document.getElementById("phone").value,
    btnDisabled: document.getElementById("submitBtn").disabled,
    btnText: document.getElementById("submitBtn").textContent,
  }))()`);
  report.check(
    "Try Sending Again keeps entered values and restores form",
    afterRetryClick.successHidden &&
      afterRetryClick.formVisible &&
      afterRetryClick.name === "QA Tester" &&
      afterRetryClick.email === "qa@example.com" &&
      afterRetryClick.phone === "" &&
      afterRetryClick.btnDisabled === false &&
      afterRetryClick.btnText === "Send My Webpage Link",
    JSON.stringify(afterRetryClick)
  );

  await submitForm();
  await waitFor(`document.getElementById("successTitle").textContent === "Registration Successful!"`, 10000, "success state");
  const success = await evaluate(`(() => ({
    title: document.getElementById("successTitle").textContent,
    retryDisplay: document.getElementById("retryBtn").style.display,
    warningDisplay: document.getElementById("warningBox").style.display,
    sentLineDisplay: document.getElementById("successSentLine").style.display,
    email: document.getElementById("successEmail").textContent,
    calls: window.__calls.length,
  }))()`);
  report.check(
    "second submit shows sent success state",
    success.title === "Registration Successful!" &&
      success.retryDisplay === "none" &&
      success.warningDisplay === "none" &&
      success.sentLineDisplay === "block" &&
      success.email === "qa@example.com" &&
      success.calls === 2,
    JSON.stringify(success)
  );

  /* ===== Scenario B: 409 ALREADY_SENT -> inline email error ===== */
  await openDetails("duplicate");
  await fillForm("QA Tester", "qa@example.com", "");
  await queueResponses([
    {
      status: 409,
      body: {
        ok: false,
        error: "This email is already registered and its webpage link has already been sent.",
        reason: "ALREADY_SENT",
      },
    },
  ]);
  await submitForm();
  await waitFor(`document.getElementById("errEmail").classList.contains("show")`, 8000, "inline email error");
  const duplicate = await evaluate(`(() => ({
    errVisible: document.getElementById("errEmail").classList.contains("show"),
    errText: document.getElementById("errEmail").textContent,
    emailInvalid: document.getElementById("email").classList.contains("invalid"),
    successShown: document.getElementById("successState").classList.contains("show"),
    alerts: window.__alerts.length,
    btnDisabled: document.getElementById("submitBtn").disabled,
    btnText: document.getElementById("submitBtn").textContent,
  }))()`);
  report.check(
    "409 ALREADY_SENT shows inline email error and resets button",
    duplicate.errVisible &&
      duplicate.emailInvalid &&
      /already registered/i.test(duplicate.errText) &&
      !duplicate.successShown &&
      duplicate.alerts === 0 &&
      duplicate.btnDisabled === false &&
      duplicate.btnText === "Send My Webpage Link",
    JSON.stringify(duplicate).slice(0, 300)
  );

  /* ===== Scenario C: 500 config error -> alert, form kept ===== */
  await openDetails("config");
  await fillForm("QA Tester", "qa@example.com", "");
  await queueResponses([
    {
      status: 500,
      body: { ok: false, error: "Email service is not configured on the server yet. Please contact the event team." },
    },
  ]);
  await submitForm();
  await waitFor(`window.__alerts.length === 1`, 8000, "config error alert");
  const configErr = await evaluate(`(() => ({
    alert: window.__alerts[0],
    formVisible: document.getElementById("detailsForm").style.display !== "none",
    successShown: document.getElementById("successState").classList.contains("show"),
    btnDisabled: document.getElementById("submitBtn").disabled,
    btnText: document.getElementById("submitBtn").textContent,
  }))()`);
  report.check(
    "500 config error alerts and keeps form",
    /not configured/i.test(configErr.alert || "") &&
      configErr.formVisible &&
      !configErr.successShown &&
      configErr.btnDisabled === false &&
      configErr.btnText === "Send My Webpage Link",
    JSON.stringify(configErr).slice(0, 260)
  );

  /* ===== Scenario D: client validation blocks fetch ===== */
  await openDetails("validation");
  await queueResponses([]);
  await submitForm();
  await waitFor(`document.getElementById("errName").classList.contains("show")`, 5000, "name validation");
  const emptyValidation = await evaluate(`(() => ({
    errName: document.getElementById("errName").textContent,
    errEmailVisible: document.getElementById("errEmail").classList.contains("show"),
    calls: window.__calls.length,
  }))()`);
  report.check(
    "empty submit shows client errors without fetch",
    /at least 2/i.test(emptyValidation.errName) && emptyValidation.errEmailVisible && emptyValidation.calls === 0,
    JSON.stringify(emptyValidation)
  );

  await fillForm("QA", "qa@example.com", "123");
  await queueResponses([]);
  await submitForm();
  await waitFor(`document.getElementById("errPhone").classList.contains("show")`, 5000, "phone validation");
  const phoneValidation = await evaluate(`(() => ({
    errPhone: document.getElementById("errPhone").textContent,
    calls: window.__calls.length,
  }))()`);
  report.check(
    "invalid phone blocks submit without fetch",
    /7–15 digits/i.test(phoneValidation.errPhone) && phoneValidation.calls === 0,
    JSON.stringify(phoneValidation)
  );
}

try {
  await run();
} catch (err) {
  report.check("details UI suite completed", false, err?.message || String(err));
} finally {
  try {
    ws?.close();
  } catch {}
  try {
    child?.kill();
  } catch {}
  if (profile) {
    await sleep(300);
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {
      /* Chrome may still hold the profile; harmless temp folder */
    }
  }
}

emitReport(report);
