/* ========================================================================
   BUILD LAH Cloud — v208 · api/send.mjs
   Vercel serverless function: receives form details from details.html,
   stores/claims the registration in Supabase, then sends the webpage link
   over SMTP (Nodemailer). No third-party email API is used.

   Credentials live ONLY in Vercel Environment Variables:
   - SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS
   - MAIL_FROM (optional display/from, defaults to SMTP_USER)
   - MAIL_REPLY_TO (optional)
   - SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
   - DAILY_EMAIL_LIMIT (optional, default 450, max 500)

   Delivery safety:
   - The send is awaited before responding (required on Vercel Functions).
   - A registration row is atomically claimed (SENDING) before sending, so
     two simultaneous requests cannot email the same address twice.
   - FAILED / PENDING / stale-SENDING rows can be retried; SENT rows cannot.
   - Daily cap and daily-limit reads fail closed. Rate limit falls back to
     in-memory only if the durable Supabase RPC is unavailable.
   ======================================================================== */

import { getMailConfig, sendMail, formatMailError } from "./mailer.mjs";
import {
  getSupabaseClient,
  claimRegistration,
  updateRegistrationStatus,
  checkRateLimit,
  checkDailyEmailLimit,
} from "./supabase.mjs";

const RATE_LIMIT_MAX = 12;
const RATE_LIMIT_WINDOW_SECONDS = 60;

function getDailyEmailLimit() {
  const parsed = Number.parseInt(process.env.DAILY_EMAIL_LIMIT || "450", 10);
  if (!Number.isFinite(parsed)) return 450;
  return Math.min(Math.max(parsed, 1), 500);
}

export default async function handler(req, res) {
  /* Only POST allowed */
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  /* Check SMTP configuration first so we fail before touching the DB */
  try {
    getMailConfig();
  } catch (err) {
    console.error("SMTP configuration error:", err?.message || err);
    return res.status(500).json({
      ok: false,
      error: "Email service is not configured on the server yet. Please contact the event team.",
    });
  }

  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch (err) {
    console.error("Supabase configuration error:", err?.message || err);
    return res.status(500).json({
      ok: false,
      error: "Database service is not configured on the server yet.",
    });
  }

  /* Durable per-IP rate limit (falls back to in-memory inside helper) */
  const clientIp =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.headers["x-real-ip"] ||
    req.socket?.remoteAddress ||
    "unknown";

  const rateLimit = await checkRateLimit(
    supabase,
    clientIp,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_SECONDS
  );
  if (!rateLimit.allowed) {
    return res.status(429).json({
      ok: false,
      error: "Too many registration attempts. Please wait a moment and try again.",
      retry_after: rateLimit.retryAfter || 1,
    });
  }

  /* Parse body — Vercel Node functions need manual body reading */
  let body;
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    body = JSON.parse(rawBody || "{}");
  } catch (err) {
    console.error("Body parse error:", err?.message || err);
    return res.status(400).json({ ok: false, error: "Invalid request body." });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const pageLink = typeof body?.pageLink === "string" ? body.pageLink.trim() : "";

  /* Validate required fields */
  if (name.length < 2) {
    return res.status(400).json({ ok: false, error: "Name must be at least 2 characters." });
  }
  if (name.length > 120) {
    return res.status(400).json({ ok: false, error: "Name must be 120 characters or fewer." });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ ok: false, error: "Valid email is required." });
  }
  if (phone) {
    const phoneDigits = phone.replace(/\D/g, "");
    if (phone.length > 30 || phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ ok: false, error: "Phone must be 7–15 digits." });
    }
  }
  if (!pageLink) {
    return res.status(400).json({ ok: false, error: "No webpage link provided." });
  }
  if (pageLink.length > 2000) {
    return res.status(400).json({ ok: false, error: "Webpage link is too long." });
  }
  try {
    const parsed = new URL(pageLink);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return res.status(400).json({ ok: false, error: "Webpage link must be an http(s) URL." });
    }
  } catch (_) {
    return res.status(400).json({ ok: false, error: "Webpage link is not a valid URL." });
  }

  /* Daily email cap — fail closed if Supabase cannot be checked */
  const dailyLimitValue = getDailyEmailLimit();
  let dailyLimit;
  try {
    dailyLimit = await checkDailyEmailLimit(supabase, dailyLimitValue);
  } catch (err) {
    console.error("Daily limit check failed:", err?.message || err);
    return res.status(503).json({
      ok: false,
      error: "Service temporarily unavailable. Please try again in a moment.",
    });
  }

  if (!dailyLimit.allowed) {
    return res.status(429).json({
      ok: false,
      error: "Daily email limit reached. Please try again tomorrow.",
    });
  }

  /* Insert or atomically re-claim a failed registration row */
  let registration;
  try {
    registration = await claimRegistration(supabase, { name, email, phone, pageLink });
    if (!registration.success) {
      return res.status(registration.status || 409).json({
        ok: false,
        error: registration.error,
        reason: registration.reason || "CONFLICT",
      });
    }
  } catch (err) {
    console.error("Registration claim error:", err?.message || err);
    return res.status(503).json({
      ok: false,
      error: "Service temporarily unavailable. Please try again in a moment.",
    });
  }

  const registrationId = registration.data.id;

  /* Build Singlish email content */
  const subject = "Your BUILD LAH! webpage is ready, lah!";
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(pageLink);
  const html = `
    <div style="font-family:'Outfit','Trebuchet MS',sans-serif; max-width:600px; margin:0 auto; padding:24px; background:#ffffff;">
      <h2 style="color:#002F6C; font-size:20px; margin-bottom:12px;">Hello ${safeName}!</h2>
      <p style="color:#1a1a1a; font-size:15px; line-height:1.6; margin-bottom:16px;">
        Your webpage is ready. Tap the button below to open it anytime:
      </p>
      <a href="${safeLink}" style="display:inline-block; padding:14px 26px; background:linear-gradient(105deg,#a9f2ff 0%,#66dcf8 100%); color:#04121f; font-weight:900; text-decoration:none; border-radius:10px; margin-bottom:16px;">
        Open My Webpage
      </a>
      <p style="color:#8fa6b8; font-size:13px; line-height:1.5;">
        Built with Belle at the BUILD LAH! kiosk.<br>
        If you did not request this, you can safely ignore this email.<br>
        <strong>This is an automated message — please do not reply.</strong>
      </p>
      <hr style="border:none; border-top:1px solid #eaf4fb; margin:24px 0;">
      <p style="color:#8fa6b8; font-size:11px;">
        &copy; BUILD LAH! Cloud · This link is yours to keep.
      </p>
    </div>
  `;
  const text = `Hello ${name}! Your BUILD LAH! webpage is ready. Open it here: ${pageLink}\n\nBuilt with Belle at the BUILD LAH! kiosk.\nIf you did not request this, you can safely ignore this email.\nThis is an automated message — please do not reply.`;

  /* Send over SMTP — always awaited before responding */
  let sendResult;
  try {
    sendResult = await sendMail({ to: email, subject, html, text });
  } catch (err) {
    const safeError = formatMailError(err);
    console.error("SMTP send failed:", safeError, "| registration id:", registrationId);

    try {
      await updateRegistrationStatus(supabase, registrationId, "FAILED", {
        errorMessage: safeError,
      });
    } catch (dbErr) {
      console.error(
        "Failed to mark registration FAILED:",
        dbErr?.message || dbErr,
        "| registration id:",
        registrationId
      );
    }

    return res.status(200).json({
      ok: true,
      email_sent: false,
      retryable: true,
      message: "Your details were saved, but the email could not be sent. Please try again.",
      id: registrationId,
    });
  }

  /* Email accepted by SMTP. Mark SENT; if this write fails, still report
     the truthful outcome (email did leave) and log the DB error. */
  try {
    await updateRegistrationStatus(supabase, registrationId, "SENT", {
      messageId: sendResult.messageId,
    });
  } catch (err) {
    console.error(
      "Email sent but DB status update failed:",
      err?.message || err,
      "| registration id:",
      registrationId
    );
  }

  return res.status(200).json({
    ok: true,
    email_sent: true,
    message: "Registration successful and email sent.",
    id: registrationId,
  });
}

/* Escape HTML to prevent injection */
function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
