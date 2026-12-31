/* ========================================================================
   BUILD LAH Cloud — v208 · api/mailer.mjs
   SMTP mail layer (Nodemailer). No third-party email API is used.

   Credentials live ONLY in Vercel Environment Variables:
   - SMTP_HOST   e.g. smtp.gmail.com
   - SMTP_PORT   e.g. 465
   - SMTP_SECURE true (465) or false for STARTTLS (587)
   - SMTP_USER   full mailbox address
   - SMTP_PASS   mailbox app password (never commit or log)
   - MAIL_FROM   optional; defaults to SMTP_USER (e.g. "BUILD LAH <box@gmail.com>")
   - MAIL_REPLY_TO optional

   Vercel Functions block outbound port 25 but keep 465/587 open. The
   function must AWAIT the send before responding; module-level transport
   caching lets warm Fluid compute instances reuse the configuration.
   ======================================================================== */

import nodemailer from "nodemailer";

const CONNECTION_TIMEOUT_MS = 8000;
const GREETING_TIMEOUT_MS = 8000;
const SOCKET_TIMEOUT_MS = 15000;

let cachedTransporter = null;
let cachedTransporterKey = "";

export class MailConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "MailConfigError";
  }
}

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

/* Read and validate SMTP config from server-side env only. */
export function getMailConfig() {
  const host = String(process.env.SMTP_HOST || "").trim();
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASS || "";
  const port = Number.parseInt(process.env.SMTP_PORT || "465", 10);
  const secure = parseBoolean(process.env.SMTP_SECURE, port === 465);
  const from = String(process.env.MAIL_FROM || user).trim();
  const replyTo = String(process.env.MAIL_REPLY_TO || "").trim();

  if (!host) throw new MailConfigError("SMTP_HOST is missing.");
  if (!user) throw new MailConfigError("SMTP_USER is missing.");
  if (!pass) throw new MailConfigError("SMTP_PASS is missing.");
  if (!from) throw new MailConfigError("MAIL_FROM is missing.");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new MailConfigError("SMTP_PORT is invalid.");
  }
  if (port === 25) {
    throw new MailConfigError("Port 25 is blocked on Vercel; use 465 or 587.");
  }

  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    replyTo: replyTo || undefined,
  };
}

function getTransporter(config) {
  const key = JSON.stringify([
    config.host,
    config.port,
    config.secure,
    config.user,
    config.pass,
  ]);

  if (cachedTransporter && cachedTransporterKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    /* Non-465 connections must upgrade with STARTTLS before AUTH. */
    requireTLS: !config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    pool: false,
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: GREETING_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
    tls: {
      minVersion: "TLSv1.2",
    },
    logger: false,
    debug: false,
  });
  cachedTransporterKey = key;

  return cachedTransporter;
}

/* Send one message. Always awaited before the serverless response returns. */
export async function sendMail({ to, subject, html, text }) {
  const config = getMailConfig();
  const transporter = getTransporter(config);

  let info;
  try {
    info = await transporter.sendMail({
      from: config.from,
      to,
      replyTo: config.replyTo,
      subject,
      html,
      text,
    });
  } catch (err) {
    const wrapped = new Error("SMTP send failed");
    wrapped.cause = err;
    wrapped.code = err?.code || "SMTP_ERROR";
    wrapped.command = err?.command;
    wrapped.response = err?.response;
    throw wrapped;
  }

  const accepted = Array.isArray(info?.accepted) ? info.accepted : [];
  if (accepted.length === 0) {
    const wrapped = new Error("SMTP server did not accept the recipient");
    wrapped.code = "SMTP_NOT_ACCEPTED";
    wrapped.response = info?.response;
    wrapped.rejected = Array.isArray(info?.rejected) ? info.rejected : [];
    throw wrapped;
  }

  return {
    messageId: info?.messageId || null,
    accepted,
    rejected: Array.isArray(info?.rejected) ? info.rejected : [],
    response: info?.response || "",
  };
}

/* Concise, credential-free error text for logs and Supabase. */
export function formatMailError(err) {
  const cause = err?.cause || err;
  const code = String(cause?.code || err?.code || "SMTP_ERROR");
  const detail = String(
    cause?.response || err?.response || cause?.message || err?.message || "SMTP send failed"
  );
  const clean = `${code}: ${detail}`
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return clean.slice(0, 500);
}
