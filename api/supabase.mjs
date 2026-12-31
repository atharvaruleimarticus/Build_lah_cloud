/* ========================================================================
   BUILD LAH Cloud — v208 · api/supabase.mjs
   Supabase server helper: registration delivery state machine, durable
   rate limiting, and daily send cap.

   Credentials live ONLY in Vercel Environment Variables:
   - SUPABASE_URL
   - SUPABASE_SERVICE_ROLE_KEY

   Registration states:
   PENDING -> SENDING -> SENT
                      -> FAILED -> SENDING (retry)

   Only a FAILED/PENDING row or a stale SENDING row can be claimed again.
   A SENT email is never re-sent automatically.
   ======================================================================== */

import { createClient } from "@supabase/supabase-js";

const DB_REQUEST_TIMEOUT_MS = 6000;
const STALE_SENDING_MS = 120000; /* 2 min > function maxDuration + buffer */
const DELIVERY_ERROR_MAX = 500;
const MESSAGE_ID_MAX = 255;

/* ===== Client ===== */

function fetchWithTimeout(timeoutMs = DB_REQUEST_TIMEOUT_MS) {
  return async (input, init = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("Supabase request timed out")), timeoutMs);

    const parentSignal = init.signal;
    const onParentAbort = () => controller.abort(parentSignal.reason);
    if (parentSignal) {
      if (parentSignal.aborted) onParentAbort();
      else parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }

    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
    }
  };
}

/* Create Supabase client (server-side only). */
export function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase credentials not configured on server.");
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      fetch: fetchWithTimeout(DB_REQUEST_TIMEOUT_MS),
    },
  });
}

/* ===== Helpers ===== */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

/* Retry a read / idempotent write on transient Supabase or network errors. */
async function runWithRetry(operation, attempts = 2, baseDelayMs = 200) {
  let lastErr = null;

  for (let i = 0; i < attempts; i++) {
    try {
      const result = await operation();
      if (result && result.error) throw result.error;
      return result;
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await sleep(baseDelayMs * (i + 1));
    }
  }

  throw lastErr;
}

/* ===== Registration state machine ===== */

async function fetchRegistrationByEmail(supabase, email) {
  const result = await runWithRetry(
    () =>
      supabase
        .from("registered_users")
        .select("*")
        .eq("email", email)
        .maybeSingle(),
    2,
    200
  );
  return result.data || null;
}

function alreadySentResult() {
  return {
    success: false,
    status: 409,
    reason: "ALREADY_SENT",
    error: "This email is already registered and its webpage link has already been sent.",
  };
}

function inProgressResult() {
  return {
    success: false,
    status: 409,
    reason: "IN_PROGRESS",
    error: "An email is already being sent to this address. Please wait a moment and check your inbox.",
  };
}

async function claimExistingRegistration(supabase, existing, { name, phone, pageLink }) {
  if (existing.email_status === "SENT") return alreadySentResult();

  const lastAttempt = existing.last_attempt_at ? new Date(existing.last_attempt_at).getTime() : 0;
  const isFreshSending =
    existing.email_status === "SENDING" &&
    Number.isFinite(lastAttempt) &&
    lastAttempt > 0 &&
    Date.now() - lastAttempt < STALE_SENDING_MS;

  if (isFreshSending) return inProgressResult();

  const currentAttempt = Number.isFinite(Number(existing.attempt_count))
    ? Number(existing.attempt_count)
    : 0;
  const nowIso = new Date().toISOString();

  /* Conditional update = atomic claim. If two retries race, only one
     matches attempt_count/status and gets the row back. */
  const result = await supabase
    .from("registered_users")
    .update({
      name: name.trim(),
      phone: phone ? phone.trim() : null,
      page_link: pageLink,
      email_status: "SENDING",
      attempt_count: currentAttempt + 1,
      last_attempt_at: nowIso,
      delivery_error: null,
      email_sent_timestamp: null,
      provider_message_id: null,
    })
    .eq("id", existing.id)
    .eq("attempt_count", currentAttempt)
    .in("email_status", ["PENDING", "FAILED", "SENDING"])
    .select()
    .maybeSingle();

  if (result.error) throw result.error;
  if (!result.data) return inProgressResult();

  return { success: true, data: result.data, retried: true };
}

/* Insert a new registration or re-claim a FAILED/PENDING/stale SENDING one.
   New rows start in SENDING with attempt_count = 1. */
export async function claimRegistration(supabase, { name, email, phone, pageLink }) {
  const normalizedEmail = normalizeEmail(email);
  const nowIso = new Date().toISOString();

  let existing;
  try {
    existing = await fetchRegistrationByEmail(supabase, normalizedEmail);
  } catch (err) {
    /* Read failed — fail closed; caller returns a temporary-unavailable error. */
    throw err;
  }

  if (existing) {
    return claimExistingRegistration(supabase, existing, { name, phone, pageLink });
  }

  const result = await supabase
    .from("registered_users")
    .insert([
      {
        name: name.trim(),
        email: normalizedEmail,
        phone: phone ? phone.trim() : null,
        page_link: pageLink,
        registration_timestamp: nowIso,
        email_status: "SENDING",
        attempt_count: 1,
        last_attempt_at: nowIso,
        delivery_error: null,
        provider_message_id: null,
      },
    ])
    .select()
    .single();

  if (result.error) {
    if (result.error.code === "23505") {
      /* Another request inserted this email between our lookup and insert. */
      const raced = await fetchRegistrationByEmail(supabase, normalizedEmail);
      if (raced) return claimExistingRegistration(supabase, raced, { name, phone, pageLink });
      return inProgressResult();
    }
    throw result.error;
  }

  return { success: true, data: result.data, retried: false };
}

/* Move a claimed row to SENT or FAILED. Idempotent, so safe to retry. */
export async function updateRegistrationStatus(supabase, id, status, options = {}) {
  const nowIso = new Date().toISOString();
  const payload = {
    email_status: status,
    last_attempt_at: nowIso,
  };

  if (status === "SENT") {
    payload.email_sent_timestamp = nowIso;
    payload.delivery_error = null;
    if (options.messageId) {
      payload.provider_message_id = String(options.messageId).slice(0, MESSAGE_ID_MAX);
    }
  } else if (status === "FAILED") {
    payload.email_sent_timestamp = null;
    payload.delivery_error = String(options.errorMessage || "Email delivery failed").slice(
      0,
      DELIVERY_ERROR_MAX
    );
  } else {
    throw new Error(`Unsupported registration status: ${status}`);
  }

  const result = await runWithRetry(
    () =>
      supabase
        .from("registered_users")
        .update(payload)
        .eq("id", id)
        .select()
        .single(),
    3,
    250
  );

  return result.data;
}

/* ===== Rate limiting ===== */

const rateLimitMap = new Map();

/* In-memory fallback if the Supabase RPC is unavailable. */
function checkRateLimitMemory(ip, maxRequests = 12, windowSeconds = 60) {
  const now = Date.now();
  const windowStart = now - windowSeconds * 1000;

  if (!rateLimitMap.has(ip)) rateLimitMap.set(ip, []);
  const requests = rateLimitMap.get(ip).filter((ts) => ts > windowStart);

  if (requests.length >= maxRequests) {
    const oldestRequest = Math.min(...requests);
    const retryAfter = Math.ceil((oldestRequest + windowSeconds * 1000 - now) / 1000);
    rateLimitMap.set(ip, requests);
    return { allowed: false, retryAfter };
  }

  requests.push(now);
  rateLimitMap.set(ip, requests);
  return { allowed: true };
}

/* Durable per-IP limit through the check_rate_limit RPC (works across
   serverless instances). Falls back to in-memory only if the RPC fails. */
export async function checkRateLimit(supabase, ip, maxRequests = 12, windowSeconds = 60) {
  const key = String(ip || "unknown").slice(0, 45);

  try {
    const result = await runWithRetry(
      () =>
        supabase.rpc("check_rate_limit", {
          p_ip: key,
          p_max_requests: maxRequests,
          p_window_seconds: windowSeconds,
        }),
      2,
      150
    );

    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    if (!row || typeof row.allowed !== "boolean") {
      throw new Error("Rate limit RPC returned no result.");
    }

    return {
      allowed: row.allowed,
      retryAfter: Number(row.retry_after) || 0,
    };
  } catch (err) {
    console.error("Rate limit RPC failed, using in-memory fallback:", err?.message || err);
    return checkRateLimitMemory(key, maxRequests, windowSeconds);
  }
}

/* ===== Daily email cap ===== */

/* Count emails SENT today (UTC). Callers must fail closed on errors. */
export async function checkDailyEmailLimit(supabase, maxEmails = 450) {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const result = await runWithRetry(
    () =>
      supabase
        .from("registered_users")
        .select("id", { count: "exact", head: true })
        .eq("email_status", "SENT")
        .gte("email_sent_timestamp", startOfDay.toISOString()),
    2,
    250
  );

  const count = Number(result.count) || 0;
  return {
    allowed: count < maxEmails,
    count,
    limit: maxEmails,
  };
}
