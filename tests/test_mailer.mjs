/* SMTP mailer unit checks + a real send through an Ethereal test mailbox. */
import nodemailer from "nodemailer";
import { createReport, emitReport } from "./_lib.mjs";

const report = createReport();
const ENV_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "MAIL_FROM", "MAIL_REPLY_TO"];
for (const key of ENV_KEYS) delete process.env[key];

function withTimeout(promise, ms, label) {
  let timer = null;
  return Promise.race([
    promise.finally(() => timer && clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]);
}

try {
  const mailer = await import("../api/mailer.mjs");

  /* 1. Missing config rejected with MailConfigError */
  let missingError = null;
  try {
    mailer.getMailConfig();
  } catch (err) {
    missingError = err;
  }
  report.check(
    "missing SMTP env rejected",
    missingError instanceof mailer.MailConfigError && /SMTP_HOST/.test(missingError.message),
    missingError ? `${missingError.name}: ${missingError.message}` : "no error thrown"
  );

  /* 2. Port 25 blocked on Vercel */
  process.env.SMTP_HOST = "smtp.gmail.com";
  process.env.SMTP_USER = "sender@example.com";
  process.env.SMTP_PASS = "app-password";
  process.env.SMTP_PORT = "25";
  process.env.SMTP_SECURE = "false";
  let port25Error = null;
  try {
    mailer.getMailConfig();
  } catch (err) {
    port25Error = err;
  }
  report.check(
    "port 25 rejected",
    port25Error instanceof mailer.MailConfigError && /Port 25/.test(port25Error.message),
    port25Error ? port25Error.message : "no error thrown"
  );

  /* 3. Port 465 defaults + MAIL_FROM defaults to SMTP_USER */
  process.env.SMTP_PORT = "465";
  delete process.env.SMTP_SECURE;
  delete process.env.MAIL_FROM;
  delete process.env.MAIL_REPLY_TO;
  let cfg = null;
  try {
    cfg = mailer.getMailConfig();
  } catch (err) {
    report.check("default config parses", false, err.message);
  }
  if (cfg) {
    report.check(
      "465 defaults to secure + SMTP_USER from",
      cfg.port === 465 && cfg.secure === true && cfg.from === "sender@example.com" && cfg.replyTo === undefined,
      JSON.stringify({ port: cfg.port, secure: cfg.secure, from: cfg.from, replyTo: cfg.replyTo })
    );
  }

  /* 4. 587 STARTTLS config + custom from/reply-to */
  process.env.SMTP_PORT = "587";
  process.env.SMTP_SECURE = "false";
  process.env.MAIL_FROM = "BUILD LAH <sender@example.com>";
  process.env.MAIL_REPLY_TO = "no-reply@build-lah-cloud.vercel.app";
  cfg = mailer.getMailConfig();
  report.check(
    "587 config parsed",
    cfg.port === 587 && cfg.secure === false && cfg.from === "BUILD LAH <sender@example.com>" && cfg.replyTo === "no-reply@build-lah-cloud.vercel.app",
    JSON.stringify({ port: cfg.port, secure: cfg.secure, from: cfg.from, replyTo: cfg.replyTo })
  );

  /* 5. Invalid port + blank password rejected */
  process.env.SMTP_PORT = "not-a-port";
  let invalidPort = null;
  try {
    mailer.getMailConfig();
  } catch (err) {
    invalidPort = err;
  }
  report.check(
    "invalid SMTP_PORT rejected",
    invalidPort instanceof mailer.MailConfigError && /SMTP_PORT/.test(invalidPort.message),
    invalidPort ? invalidPort.message : "no error thrown"
  );

  process.env.SMTP_PORT = "465";
  process.env.SMTP_PASS = "";
  let blankPass = null;
  try {
    mailer.getMailConfig();
  } catch (err) {
    blankPass = err;
  }
  report.check(
    "blank SMTP_PASS rejected",
    blankPass instanceof mailer.MailConfigError && /SMTP_PASS/.test(blankPass.message),
    blankPass ? blankPass.message : "no error thrown"
  );

  /* 6. Error formatter stays one-line and bounded */
  const formatted = mailer.formatMailError({
    message: "SMTP send failed",
    code: "SMTP_ERROR",
    cause: {
      code: "EAUTH",
      response: "535-5.7.8 Username and Password not accepted.\r\nMore info line",
    },
  });
  report.check(
    "formatMailError is concise single-line",
    formatted.startsWith("EAUTH: ") &&
      !/[\r\n\t]/.test(formatted) &&
      formatted.length <= 500 &&
      !formatted.includes("app-password"),
    formatted.slice(0, 140)
  );

  /* 7. Real send through an Ethereal test account */
  const acct = await withTimeout(nodemailer.createTestAccount(), 30000, "createTestAccount");
  process.env.SMTP_HOST = acct.smtp.host;
  process.env.SMTP_PORT = String(acct.smtp.port);
  process.env.SMTP_SECURE = String(Boolean(acct.smtp.secure));
  process.env.SMTP_USER = acct.user;
  process.env.SMTP_PASS = acct.pass;
  process.env.MAIL_FROM = `BUILD LAH <${acct.user}>`;
  process.env.MAIL_REPLY_TO = "no-reply@build-lah-cloud.vercel.app";

  const sendResult = await withTimeout(
    mailer.sendMail({
      to: acct.user,
      subject: "BUILD LAH cloud SMTP pipeline self-test",
      html: "<p>Hello <b>SMTP</b></p>",
      text: "Hello SMTP",
    }),
    30000,
    "Ethereal sendMail"
  );

  report.check(
    "Ethereal SMTP send accepted",
    Boolean(sendResult.messageId) &&
      Array.isArray(sendResult.accepted) &&
      sendResult.accepted.length === 1 &&
      sendResult.rejected.length === 0,
    JSON.stringify({ messageId: sendResult.messageId, accepted: sendResult.accepted?.length, rejected: sendResult.rejected?.length })
  );
} catch (err) {
  report.check("mailer suite completed", false, err?.message || String(err));
}

emitReport(report);
