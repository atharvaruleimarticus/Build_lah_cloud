/* Opt-in live email E2E test. Sends ONE real email through the deployed
   /api/send, verifies the Supabase row, then checks a duplicate submit
   returns 409 ALREADY_SENT without resending.

   Required:  TEST_EMAIL_TO=you+qa@example.com
   Optional:  TEST_PAGE_LINK=https://<published-page-url>  (default https://example.com/)
              TEST_EMAIL_ALIAS=0    disable Gmail +alias (alias is default for gmail.com)
              TEST_CLEANUP=1        delete the test row after verification
*/
import {
  createReport,
  emitReport,
  escapeSqlString,
  fetchWithTimeout,
  sleep,
  supabaseSql,
  CLOUD_URL,
} from "./_lib.mjs";

const report = createReport();

const baseEmail = (process.env.TEST_EMAIL_TO || "").trim();
const pageLink = (process.env.TEST_PAGE_LINK || "https://example.com/").trim();
const name = "QA Pipeline";

function withGmailAlias(email) {
  if (process.env.TEST_EMAIL_ALIAS === "0") return { email, aliased: false };
  const at = email.lastIndexOf("@");
  if (at <= 0) return { email, aliased: false };
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (!["gmail.com", "googlemail.com"].includes(domain)) return { email, aliased: false };
  if (local.includes("+")) return { email, aliased: false };
  return { email: `${local}+blqa${Date.now()}@${domain}`, aliased: true };
}

async function postSend(payload) {
  const endpoint = `${CLOUD_URL}/api/send`;
  const init = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
  let res = await fetchWithTimeout(endpoint, init, 100000);
  if (res.status === 429) {
    const waitSeconds = Math.min(Math.max(Number(res.json?.retry_after) || 60, 1), 65);
    await sleep((waitSeconds + 1) * 1000);
    res = await fetchWithTimeout(endpoint, init, 100000);
  }
  return res;
}

function fetchRow(email) {
  return supabaseSql(
    `select id, email, email_status, attempt_count, provider_message_id,
            email_sent_timestamp, delivery_error, page_link
       from public.registered_users
      where email = '${escapeSqlString(email)}'
      order by id desc limit 1;`
  );
}

try {
  if (!baseEmail) {
    report.check("TEST_EMAIL_TO configured", false, "set TEST_EMAIL_TO to run the live email E2E suite");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(baseEmail)) {
    report.check("TEST_EMAIL_TO valid", false, `invalid address: ${baseEmail}`);
  } else if (!/^https?:\/\//i.test(pageLink)) {
    report.check("TEST_PAGE_LINK valid", false, "must start with http:// or https://");
  } else {
    const target = withGmailAlias(baseEmail);
    const targetEmail = target.email;
    const payload = { name, email: targetEmail, phone: "", pageLink };

    /* 1. First submit should save + send */
    const first = await postSend(payload);
    report.check(
      "first submit reaches /api/send",
      first.status !== 429,
      `status=${first.status} body=${first.text.slice(0, 160)}`
    );
    report.check(
      "first submit sends email (200 email_sent:true)",
      first.status === 200 && first.json?.ok === true && first.json?.email_sent === true,
      `status=${first.status} body=${first.text.slice(0, 200)}`
    );
    const firstId = first.json?.id;

    /* 2. Supabase row must be SENT with attempt metadata */
    let rowBefore = null;
    if (first.status === 200 && first.json?.ok === true) {
      const db = fetchRow(targetEmail);
      report.check("supabase row query works", db.ok, db.ok ? "" : db.error);
      rowBefore = db.ok ? db.rows[0] || null : null;
      report.check("registration row exists", Boolean(rowBefore), `no row for target`);
      if (rowBefore) {
        report.check("row email_status = SENT", rowBefore.email_status === "SENT", String(rowBefore.email_status));
        report.check(
          "row attempt_count >= 1",
          Number(rowBefore.attempt_count) >= 1,
          String(rowBefore.attempt_count)
        );
        report.check(
          "row provider_message_id populated",
          Boolean(rowBefore.provider_message_id),
          String(rowBefore.provider_message_id || "(empty)")
        );
        report.check(
          "row delivery_error cleared",
          rowBefore.delivery_error == null,
          String(rowBefore.delivery_error || "").slice(0, 120)
        );
        report.check(
          "row email_sent_timestamp populated",
          Boolean(rowBefore.email_sent_timestamp),
          String(rowBefore.email_sent_timestamp || "(empty)")
        );
        report.check("row page_link matches request", rowBefore.page_link === pageLink, String(rowBefore.page_link || ""));
        report.check("response id matches row id", Number(firstId) === Number(rowBefore.id), `response=${firstId} row=${rowBefore.id}`);
      }
    }

    /* 3. Duplicate submit must NOT resend */
    if (first.status === 200 && first.json?.email_sent === true) {
      const beforeAttempts = rowBefore ? Number(rowBefore.attempt_count) : null;
      const beforeSentAt = rowBefore ? rowBefore.email_sent_timestamp : null;

      const second = await postSend(payload);
      report.check(
        "duplicate submit returns 409 ALREADY_SENT",
        second.status === 409 && second.json?.ok === false && second.json?.reason === "ALREADY_SENT",
        `status=${second.status} body=${second.text.slice(0, 160)}`
      );

      const dbAfter = fetchRow(targetEmail);
      if (dbAfter.ok && dbAfter.rows[0]) {
        const rowAfter = dbAfter.rows[0];
        report.check(
          "duplicate submit did not increment attempt_count",
          Number(rowAfter.attempt_count) === beforeAttempts,
          `before=${beforeAttempts} after=${rowAfter.attempt_count}`
        );
        report.check(
          "duplicate submit did not change email_sent_timestamp",
          String(rowAfter.email_sent_timestamp) === String(beforeSentAt),
          `before=${beforeSentAt} after=${rowAfter.email_sent_timestamp}`
        );
      } else {
        report.check("row unchanged after duplicate", false, dbAfter.error || "row missing");
      }
    }

    /* 4. Optional cleanup */
    if (rowBefore && process.env.TEST_CLEANUP === "1") {
      const cleanup = supabaseSql(
        `delete from public.registered_users where id = ${Number(rowBefore.id)} and email = '${escapeSqlString(targetEmail)}' returning id;`,
        { write: true }
      );
      report.check("test row cleaned up", cleanup.ok, cleanup.ok ? "" : cleanup.error);
    }
  }
} catch (err) {
  report.check("email E2E suite completed", false, err?.message || String(err));
}

emitReport(report);
