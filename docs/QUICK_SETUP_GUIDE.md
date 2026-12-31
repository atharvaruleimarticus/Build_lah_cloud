# Supabase + SMTP Setup — Quick Guide (v208)

## Step 1: Create Supabase Project (2 minutes)
1. Go to **https://supabase.com**
2. Click **"Start your project"** → **"Continue with GitHub"**
3. Click **"New project"**
4. Fill in:
   - **Name:** `build-lah-cloud`
   - **Database Password:** generate and save it
   - **Region:** **Southeast Asia (Singapore)**
5. Click **"Create new project"** and wait 2-3 minutes

---

## Step 2: Create Database Objects (1 minute)
In the Supabase **SQL Editor**, run the files in `supabase/migrations/` **in order**:
1. `001_create_tables.sql`
2. `002_enable_rls.sql`
3. `003_smtp_state.sql` (adds `attempt_count`, `last_attempt_at`, `provider_message_id`, adds the `check_rate_limit` RPC, and fixes RLS)

For an existing database, only `003_smtp_state.sql` is needed. It is safe to re-run.

---

## Step 3: Get Your Supabase Keys (1 minute)
In the Supabase dashboard: **Settings → API**
- **Project URL** — `https://abcdefgh.supabase.co`
- **service_role key** — starts with `eyJ...`; **KEEP SECRET!**

---

## Step 4: Prepare the Sending Mailbox
1. Use a dedicated Gmail account (recommended) or another SMTP mailbox.
2. Turn on **2-Step Verification** for the Google account.
3. Create an **App Password** (Google Account → Security → App passwords).
4. Remember:
   - Use the 16-character app password, not your normal password.
   - Gmail free limit is about 500 recipients/day; the app defaults to 450/day.

---

## Step 5: Add Environment Variables to Vercel (1 minute)
Vercel project → **Settings → Environment Variables** (Production, plus Preview/Development if used):

| Name | Value |
|------|-------|
| `SUPABASE_URL` | Your Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service_role key (Secret) |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` (`true` for 465, `false` for 587 STARTTLS) |
| `SMTP_USER` | Your mailbox address |
| `SMTP_PASS` | Your app password (Secret) |
| `MAIL_FROM` | `BUILD LAH <your mailbox address>` |
| `MAIL_REPLY_TO` | `no-reply@build-lah-cloud.vercel.app` (keeps replies out of the sending Gmail inbox) |
| `DAILY_EMAIL_LIMIT` | `450` (optional; max 500) |

Redeploy after adding or changing env vars: `npx vercel --prod`

---

## Step 6: Test It
1. Open **https://build-lah-cloud.vercel.app/kiosk.html**
2. Build a webpage and scan the QR code
3. Fill in Name, Email, optional Phone
4. Click **"Send My Webpage Link"**
5. Check the inbox (and spam folder)

Verify in Supabase **Table Editor → `registered_users`**:
- `email_status = SENT`
- `provider_message_id` populated
- `attempt_count >= 1`

---

## Troubleshooting

### "Email service is not configured"
- Check all `SMTP_*` vars are set for **Production**
- Redeploy after saving env vars

### "Email could not be sent" / "Try Sending Again"
- Check `delivery_error` on the `registered_users` row
- Common causes: wrong app password used instead of App Password, 2FA off, `MAIL_FROM` not matching `SMTP_USER`, Gmail account locked, daily limit reached
- Fix the issue, then use **Try Sending Again** on the details page — the same `FAILED` row is retried (no duplicate-email error)

### "An email is already being sent to this address"
- Wait a moment and check inbox
- A crashed `SENDING` row becomes retryable after 2 minutes

### "This email is already registered"
- Expected: an email marked `SENT` is not re-sent automatically
- Use a different email, or delete the `SENT` test row in Supabase

### SMTP timeouts on Vercel
- Vercel blocks outbound port 25 — use 465 (`SMTP_SECURE=true`) or 587 (`SMTP_SECURE=false`)
- `api/send.mjs` has `maxDuration: 90`; Nodemailer timeouts are 8s connection, 8s greeting, 15s socket

### Rate limit exceeded
- 12 requests per 60 seconds per IP, stored in `rate_limits`

---

## What You Get
- Database storing all registrations
- Email delivery over SMTP (Nodemailer) — no third-party email API
- Retry-safe state machine: `PENDING → SENDING → SENT` / `FAILED`
- Atomic claim so simultaneous requests cannot double-send
- Durable rate limiting (12 requests/min per IP)
- Daily limit (default 450 emails/day, configurable up to 500)
- Automatic retry for failed rows, deduplicated for sent rows
- Status tracking in Supabase
