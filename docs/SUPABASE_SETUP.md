# Supabase + SMTP Setup Guide — BUILD LAH Cloud v208

This guide walks you through setting up Supabase and the SMTP mailbox used by the BUILD LAH Cloud registration form. The form sends its email directly over SMTP (Nodemailer) — no third-party email API is used.

---

## Prerequisites

1. A GitHub account (Supabase login)
2. The BUILD LAH Cloud project deployed on Vercel
3. A mailbox that allows SMTP with an app password (for example, a dedicated Gmail account with 2-Step Verification enabled)

---

## Step 1: Create Supabase Project

1. Go to [https://supabase.com](https://supabase.com)
2. Click **"Start your project"**
3. **Sign in with GitHub**
4. Click **"New project"**
5. Fill in:
   - **Name:** `build-lah-cloud`
   - **Database Password:** (generate a strong password and save it)
   - **Region:** Choose closest to Singapore (e.g., `Southeast Asia (Singapore)`)
6. Click **"Create new project"**
7. Wait 2-3 minutes for provisioning

---

## Step 2: Create Database Tables

Run these files from `supabase/migrations/` **in order** in the Supabase **SQL Editor**:

1. `001_create_tables.sql` — creates `registered_users`, `rate_limits`, `daily_email_log`, the daily counter trigger, indexes, RLS, and the registration columns.
2. `002_enable_rls.sql` — enables RLS on `rate_limits` and `daily_email_log`.
3. `003_smtp_state.sql` — adds the SMTP state/retry columns and the durable `check_rate_limit` RPC, and removes the old broken anonymous RLS policy.

For an existing database created before v208, only `003_smtp_state.sql` is needed; it renames the legacy message-id column to `provider_message_id` and is safe to run more than once.

In the SQL Editor: click **"New query"**, paste one file at a time, and click **"Run"**.

This creates:
- `registered_users` — stores form submissions and delivery state (`PENDING`, `SENDING`, `SENT`, `FAILED`)
- `rate_limits` — persistent per-IP rate limiting across serverless instances
- `daily_email_log` — tracks daily email counts
- `check_rate_limit(...)` — atomic rate-limit RPC called by `api/supabase.mjs`

---

## Step 3: Get Supabase API Credentials

1. In the Supabase dashboard, go to **Settings** (gear icon, left sidebar)
2. Go to **API**
3. Copy:
   - **Project URL** — looks like `https://xxxxx.supabase.co`
   - **service_role key** — starts with `eyJ...`; **KEEP SECRET!**

**Important:** The `service_role` key bypasses Row Level Security. Never expose it in frontend code.

---

## Step 4: Prepare the Sending Mailbox

Recommended for the POC: a **dedicated Gmail account** (not a personal account).

1. Create the Gmail account you want users to see as the sender.
2. Enable **2-Step Verification** on that Google account.
3. Open **Google Account → Security → App passwords** and create an app password for "BUILD LAH Cloud".
   - Use the 16-character app password, **not** the normal Google password.
   - Google Workspace accounts may have App Passwords or SMTP AUTH disabled by the admin.
4. Keep the address and app password ready for Vercel env vars. Never commit them to Git or paste them in chat.

Gmail's free sending limit is about **500 recipients/day**; the app defaults to a safer cap of **450/day**. Gmail SMTP is a temporary no-domain bridge; switching to a client mailbox or a domain-based provider later only requires changing the SMTP env vars.

---

## Step 5: Add Environment Variables to Vercel

In the Vercel project: **Settings → Environment Variables** (add to **Production**, and Preview/Development if you use them):

| Name | Value | Notes |
|------|-------|-------|
| `SUPABASE_URL` | Your Project URL | Required |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service_role key | Required, Secret |
| `SMTP_HOST` | `smtp.gmail.com` | Required |
| `SMTP_PORT` | `465` | Required; 465 (TLS) or 587 (STARTTLS). Port 25 is blocked on Vercel |
| `SMTP_SECURE` | `true` | Required; `true` for 465, `false` for 587 |
| `SMTP_USER` | The full mailbox address | Required |
| `SMTP_PASS` | The app password | Required, Secret |
| `MAIL_FROM` | `BUILD LAH <same address as SMTP_USER>` | Optional; defaults to `SMTP_USER` |
| `MAIL_REPLY_TO` | `no-reply@build-lah-cloud.vercel.app` | Optional; keeps replies out of the sending Gmail inbox |
| `DAILY_EMAIL_LIMIT` | `450` | Optional; default 450, max 500 |

After changing env vars, **redeploy** — Vercel env changes apply to new deployments only.

---

## Step 6: Verify Setup

1. Deploy your project to Vercel.
2. Build a webpage on the kiosk.
3. Scan the QR code and fill in the details form.
4. Check your inbox (and spam folder) — you should receive the webpage link.
5. Check Supabase **Table Editor → `registered_users`**:
   - `email_status` should be `SENT`
   - `provider_message_id` holds the SMTP message id
   - `attempt_count` is 1 (or more if retried)
6. If the email fails, the row becomes `FAILED` and the details page offers **Try Sending Again**. Retrying reuses the same row instead of failing with a duplicate-email error.

---

## Troubleshooting

### "Email service is not configured" error
- Check that `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` are set in Vercel for **Production**
- Make sure you redeployed after adding them

### "Database service is not configured" error
- Check that `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set in Vercel
- Make sure you redeployed after adding the environment variables

### Email saved but not sent / "Try Sending Again"
- Check the `delivery_error` column in `registered_users` for the exact SMTP error
- Common causes:
  - Wrong app password, or normal Google password used instead of an App Password
  - 2-Step Verification not enabled on the Google account
  - `MAIL_FROM` does not match `SMTP_USER` and is not a verified alias
  - Gmail account temporarily locked after unusual sending activity
  - Daily cap reached (`DAILY_EMAIL_LIMIT` / Gmail's 500/day limit)
- After fixing the mailbox/env, click **Try Sending Again** or submit again within the page; a `FAILED` row is re-claimed automatically.
- Check Vercel **Deployments → Runtime Logs** for `SMTP send failed` entries.

### "An email is already being sent to this address"
- Another request is currently sending to that address, or a previous function crashed mid-send
- Wait a moment and check the inbox; a stuck `SENDING` row becomes retryable after 2 minutes

### "This email is already registered" (409)
- Expected: `SENT` rows are never re-sent automatically. Use a different email, or delete the `SENT` test row in Supabase if you are testing.

### Vercel SMTP timeout / network errors
- Vercel blocks outbound **port 25**; use **465** (`SMTP_SECURE=true`) or **587** (`SMTP_SECURE=false`, STARTTLS)
- The function awaits the SMTP exchange and has `maxDuration: 90` in `vercel.json`; `api/mailer.mjs` sets 8s connection, 8s greeting, and 15s socket timeouts
- If a request is interrupted mid-send, the row stays `SENDING` for 2 minutes and then becomes retryable
- If your network blocks 465/587 entirely, switch to a mailbox/provider that allows SMTP on those ports

### Rate limit exceeded (429)
- Wait 60 seconds and try again
- Limit is 12 requests per 60 seconds per IP, stored in the `rate_limits` table (falls back to in-memory only if the RPC is unavailable)

---

## Monitoring

### View registrations in Supabase
**Table Editor → `registered_users`**:
- `email_status`: `PENDING`, `SENDING`, `SENT`, or `FAILED`
- `registration_timestamp`: first time this email submitted the form
- `email_sent_timestamp`: when the email was accepted by SMTP
- `delivery_error`: last SMTP error (if `FAILED`)
- `attempt_count` / `last_attempt_at`: retry tracking
- `provider_message_id`: SMTP message id

### Check daily email count
The daily cap counts rows whose `email_sent_timestamp` is today (UTC):
```sql
SELECT count(*) AS emails_sent_today
FROM registered_users
WHERE email_status = 'SENT'
  AND email_sent_timestamp >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
```
(`daily_email_log` is a legacy counter table from before v208 and is no longer used for the daily cap.)

### Check failed deliveries
```sql
SELECT id, name, email, attempt_count, delivery_error, last_attempt_at
FROM registered_users
WHERE email_status IN ('FAILED', 'SENDING')
ORDER BY id DESC;
```

---

## Security Notes

1. **Never commit** `.env` files or expose credentials in frontend code
2. `SUPABASE_SERVICE_ROLE_KEY` and `SMTP_PASS` are server-side only (Vercel env)
3. RLS is enabled on all tables; anonymous access is denied (the old permissive "Deny anonymous" policy was removed in `003_smtp_state.sql`)
4. Only the service role (serverless function) can read/write registration data
5. The app password grants access to the sending mailbox — use a dedicated mailbox and rotate the password if it is ever exposed
