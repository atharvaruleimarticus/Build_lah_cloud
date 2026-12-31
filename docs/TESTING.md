# QA / Regression Pipeline — BUILD LAH Cloud v208

Single entry point: `tests/run_cloud.mjs` (Node 18+). Open a terminal in the project folder (the one containing `package.json`), then run:

```powershell
node tests/run_cloud.mjs
```

Chrome is auto-detected on Windows, macOS and Linux; set `CHROME_PATH` to override the detected executable. Tests resolve all paths relative to the project folder, so the checkout can live anywhere.

`SITE` and `BRAIN` always run; every other suite can be filtered with `SUITES`:

```powershell
$env:SUITES="LOCAL,API,DETAILS_UI,MAILER,SECURITY"
node tests\run_cloud.mjs
```

## Suites

| Suite | Script | What it checks | Sends real email? | Mutates DB? |
|---|---|---|---|---|
| `SITE` | inline | deployed landing/kiosk/details pages, clean UTF-8, kiosk/index byte-identical, details UI markers, QR points to `details.html?page=<encoded>` | no | no |
| `BRAIN` | inline | `/api/brain` health + server-side SEA-LION key | no | no |
| `LOCAL` | `tests/test_local.mjs` | offline: byte-identical `kiosk.html`/`index.html`, UTF-8/Devanagari guard, JS/MJS + inline script syntax, version consistency, no Resend, no tracked secrets, dependency + `vercel.json` checks, `OPEN FULL PAGE` retained | no | no |
| `STATE` | `tests/test_state_machine.mjs` | offline state machine with a fake Supabase client: new `SENDING` insert, fresh/stale `SENDING`, `FAILED → SENDING → SENT`, `ALREADY_SENT` 409, error truncation/clearing, concurrent claim atomicity, daily cap (today UTC only + fail-closed), rate limit RPC + in-memory fallback | no | no |
| `API` | `tests/test_api.mjs` | live `/api/send`: 405 + `Allow: POST`, malformed JSON, missing/invalid name/email/phone/pageLink, no config leak | no | rate-limit hits only |
| `DETAILS_UI` | `tests/test_details_ui.mjs` | headless Chrome on live `details.html` with mocked `/api/send`: partial failure → **Try Sending Again** keeps values → success; 409 inline email error; 500 alert; client validation blocks fetch; request carries `pageLink` | no | no |
| `SECURITY` | `tests/test_security.mjs` | Supabase RLS enabled, policies restricted to `service_role`, old `Deny anonymous` policy gone, `check_rate_limit` exists/SECURITY DEFINER, execute grants, schema columns/constraints, anon REST cannot read tables or run the RPC, service-role RPC enforces limit atomically under concurrency | no | synthetic `rate_limits` rows, cleaned up |
| `MAILER` | `tests/test_mailer.mjs` | SMTP config validation (missing env, port 25 blocked, 465/587 parsing, defaults, invalid port, blank password), `formatMailError`, real send through an Ethereal test account | Ethereal only | no |
| `EMAIL` | `tests/test_email_e2e.mjs` | opt-in: real send via deployed `/api/send`, Supabase row `SENT` with message id/attempts/timestamp, duplicate submit `409 ALREADY_SENT` unchanged row | **yes** | creates 1 row (optional cleanup) |
| `UNIT` | inline | `_test_harness.html` in headless Chrome (`SKIP_UNIT=1` skips) | no (live chat calls) | no |
| `CORPUS` | `tools/test_topic_corpus.mjs` | 500-prompt corpus via Chrome | no | no |
| `AUDIO` | `tools/validate_voice_pack.mjs` | voice pack validation | no | no |
| `MODEL` | `tools/model_smoke_test.mjs` | live SEA-LION smoke test (uses API quota; only suite retried once) | no | no |

## Optional environment variables

| Variable | Used by | Meaning |
|---|---|---|
| `CLOUD_URL` | all | deployment under test (default `https://build-lah-cloud.vercel.app`) |
| `TEST_EMAIL_TO` | `EMAIL` | required to run live email E2E; `EMAIL` is `SKIP` without it |
| `TEST_PAGE_LINK` | `EMAIL` | page URL placed in the email (default `https://example.com/`; use a real published page to inspect the email) |
| `TEST_EMAIL_ALIAS` | `EMAIL` | Gmail addresses get a `+blqa<timestamp>` alias by default so repeated runs are unique; set `0` to send only to the exact address |
| `TEST_CLEANUP` | `EMAIL` | set `1` to delete the created test row after verification |
| `CHROME_PATH` | `DETAILS_UI`, `UNIT`, `CORPUS` | Chrome executable path |
| `SUPABASE_URL` | `SECURITY`, `EMAIL` | override; otherwise derived from `supabase/.temp/project-ref` |
| `SUPABASE_CLI_JS` | `SECURITY`, `EMAIL` | override path to `supabase/dist/supabase.js` if the CLI is not auto-detected |

## Requirements

- **Supabase CLI logged in and linked** to the project (`SECURITY` and `EMAIL` use `supabase db query --remote` and `supabase projects api-keys`; no DB password is needed). Auto-detected from the local project, global npm install, or `%APPDATA%\npm`.
- **Chrome** for `DETAILS_UI`, `UNIT`, `CORPUS`.
- **Internet** for `SITE`, `BRAIN`, `API`, `DETAILS_UI`, `MAILER`, `EMAIL`, `MODEL`.

## Examples

Quick deploy regression (no real email, ~1 minute):

```powershell
$env:SUITES="LOCAL,STATE,API,DETAILS_UI,MAILER,SECURITY"
node tests\run_cloud.mjs
```

Live email E2E (sends one real email, checks row + duplicate 409, then cleans the row):

```powershell
$env:TEST_EMAIL_TO="you@gmail.com"
$env:TEST_PAGE_LINK="https://vercel-publish-seven.vercel.app/api/p/<your-page-id>"
$env:TEST_CLEANUP="1"
$env:SUITES="EMAIL"
node tests\run_cloud.mjs
```

Run every suite except the live email send:

```powershell
Remove-Item Env:TEST_EMAIL_TO -ErrorAction SilentlyContinue
node tests\run_cloud.mjs
```

## Notes

- `API` makes 8 invalid requests per run; the live endpoint allows 12 requests/60 s/IP. The suite waits and retries once if it hits a `429` from an earlier run.
- `DETAILS_UI` injects a `window.fetch` mock before page scripts run, so it tests the real deployed JS/DOM without creating rows or sending mail.
- `MAILER` uses an Ethereal disposable SMTP account and never touches the production Gmail mailbox.
- `SECURITY` test IPs are prefixed `qa-...` and deleted in `finally`; no production registration rows are created.
