# BUILD LAH! — cloud version (POC)

Current version: **v208**. Deployed at **https://build-lah-cloud.vercel.app**.

This is a separate copy of the BUILD LAH! kiosk. The original project in `BUILD LAH tools` is untouched.

## What is different

Only the AI source changed. Everything else is the same: 5 screens,
catalogue chooser (9 merged ideas), 9-language routing, templates, name
extraction, scope guard, badge, QR, 30-day hosted page, download button,
confetti and SEE HOW ITS BUILT. Voice input and background music are removed;
Belle's pre-recorded voice and browser TTS stay.

| | Local project | Cloud project |
|---|---|---|
| AI | Local Ollama `127.0.0.1:11434` | `/api/brain` proxy → SEA-LION free API |
| Models | `Gemma-SEA-LION-v4.5-E2B-IT`, `mera-lion` | `Qwen-SEA-LION-v4.5-27B-IT` only (retry on failure) |
| Key | none | `SEA_LION_API_KEY` in Vercel env, never in browser |
| Request | Ollama `format:"json"`, `options` | OpenAI `response_format`, `max_tokens: 2000` |
| Reply | `body.message.content` | `body.choices[0].message.content` |
| Deploy | local CMD launcher | Vercel static + serverless functions |
| Registration email | none | SMTP via `/api/send` + Supabase state machine; see `docs/SUPABASE_SETUP.md` |

## AI's role in chat

The hosted 27B model writes the page copy for every real business request:
tagline, headline, review line and item names. Local code still owns the
category, template, theme, prices, promo, place names and the safety guard,
so a slow or confused model cannot break the page. If the model call fails,
the deterministic `chipPlan()` builds the page anyway.

`SYS` in `app.js` is written for the hosted API: the model reads one visitor
message and answers with a single JSON object — data only, never code. The
kiosk clamps every field afterwards.

## Chat guardrails

Jokes and game-build asks get a polite reply before any model call, so they
cannot turn into a page. Real details such as "10 years experience helping
students" are kept as page notes; only unrelated leftovers get a warning.

## Setup / key

1. Get a trial key at `https://playground.sea-lion.ai` (Google sign-in → API Key Manager → Create New Trial API Key).
2. From the project folder, add it to Vercel (Secret, Production):
   ```bat
   npx vercel env add SEA_LION_API_KEY
   ```
3. Redeploy:
   ```bat
   npx vercel --prod
   ```
4. Local `vercel dev` uses `.env.local` (gitignored): copy `.env.example` to `.env.local` and fill in your own values. With plain `python -m http.server`, `/api/brain` returns 404 — expected.

## Run locally / handover

- **Just use it:** open https://build-lah-cloud.vercel.app — nothing to install.
- **UI preview from the source archive (Node 18+ only, no `npm install`; works on Windows, macOS and Linux):**
  ```bat
  node tools/local_preview.mjs
  ```
  then open http://localhost:8080/kiosk.html (optional port: `node tools/local_preview.mjs 8090`). This is a static preview only: the kiosk uses its built-in deterministic page builder instead of `/api/brain`, and email registration is disabled because `/api/send` is not running. Paths are resolved relative to the project folder, so it works wherever the archive is extracted.
- **Full local app (AI copy + email):** run `npm install`, copy `.env.example` to `.env.local` and fill it with your own accounts, apply `supabase/migrations/001` → `002` → `003`, then run `npx vercel dev` and open the printed local URL + `/kiosk.html`. See `docs/SUPABASE_SETUP.md` for database and SMTP setup.
- **Secrets:** `.env.example` contains empty placeholders only. Never commit `.env.local`, real keys, app passwords or service-role tokens. Do not double-click `index.html` (`file://` mode cannot run the APIs).

## API limits (verified 08 Dec 2026)

- **10 requests per minute per key/user** — shared across all kiosks using this key
- Trial key is **POC only** — commercial use not allowed by the provider
- Key can expire without notice
- Only `Qwen-SEA-LION-v4.5-27B-IT` is available on this trial key; `Llama-SEA-LION-v3.5-70B-R` returns **403**
- No MERA LiON on this API
- `api/brain.js` uses `maxDuration: 120` because the 27B model needs a cold start over 30s
- On HTTP 429, no second call is wasted. If a local fallback still builds the page,
  Belle shows a cooldown note and the status says the API limit was reached;
  otherwise she asks the visitor to wait about a minute and try again
- The 27B model is a **thinking model**. Without
  `chat_template_kwargs: {enable_thinking:false}` it spends the whole token
  budget on `reasoning_content`, leaving `message.content` empty.
- `thinking_mode:"off"` is the v3.5 switch and does **not** work on v4.5.
- Both `app.js` and `model_smoke_test.mjs` send the working switch;
  `api/brain.js` forwards it.
- `cache: {"no-cache": true}` avoids stale cached thinking replies.
- `max_tokens` is 2000 (proxy cap 2500).

## Tests

```bat
set CLOUD_URL=https://build-lah-cloud.vercel.app
node tests\run_cloud.mjs
```

`run_cloud.mjs` now runs: `SITE` (landing/details/QR + clean UTF-8), `BRAIN`
health, `LOCAL` (offline integrity + syntax + secrets + no Resend), `STATE`
(offline claim/retry/dedupe/concurrency/rate-limit state machine), `API`
(live validation contract), `DETAILS_UI` (headless Chrome retry/success/error
states with mocked API), `SECURITY` (Supabase RLS/grants/schema/anon denial +
rate-limit RPC), `MAILER` (config + Ethereal send), optional `EMAIL` (real send
+ Supabase row + duplicate 409, set `TEST_EMAIL_TO`), then `UNIT`, `CORPUS`,
`AUDIO`, and `MODEL`.

```bat
set SUITES=LOCAL,STATE,API,DETAILS_UI,MAILER,SECURITY
node tests\run_cloud.mjs
```

See `docs/TESTING.md` for every suite, environment variable, and the opt-in
live email test. `SKIP_UNIT=1` skips only the kiosk harness; the live email
suite is skipped unless `TEST_EMAIL_TO` is set. Only `MODEL` and `MAILER` are
retried once; timeouts count as failures.

## Voice note

On the welcome screen, tapping Belle fires one `startKiosk()` only: Belle's
click stops propagation, and `startKiosk()` ignores a second call. The recorded
`voice/wav/welcome.wav` plays once — no browser TTS on top of it.

Six recorded lines remain (`welcome`, `pick_idea`, `pick_sections`,
`page_ready`, `badge`, `how_it_works`). `voice_on` and `mic_tell` were retired
with voice input. Script text lives in `voice/VOICE_SCRIPTS.txt`; the WAV files
are normalised to peak 0.75 so every line has the same loudness.

## Code style

Plain JavaScript, no frameworks, no minification. One statement per line;
long regex word lists and SVG strings are split across lines for readability.
HTML template literals and embedded QA test expressions stay whole so the
rendered output remains byte-for-byte identical.

## Files kept

- Frontend: `index.html`, `kiosk.html`, `kiosk.css`, `app.js`, `belle.js`, `templates.js`, `qr.js`, `details.html`, `showcase_options.html`, `QR_LICENSE.txt`, `bells-logo.png`, `belle-reference.png`
- API: `api/brain.js`, `api/send.mjs`, `api/mailer.mjs`, `api/supabase.mjs`, `vercel.json`, `package.json`, `package-lock.json`
- Database: `supabase/migrations/001_create_tables.sql`, `002_enable_rls.sql`, `003_smtp_state.sql`
- Voice: `voice/wav`, `voice/mp3`, `voice/VOICE_SCRIPTS.txt`
- Data: `data/singapore_taxonomy.json`, `data/topic_corpus.json`
- QA: `_test_harness.html`, `tests/{run_cloud,_lib,test_local,test_state_machine,test_api,test_details_ui,test_security,test_mailer,test_email_e2e}.mjs`, `tools/bump_version.py`, `tools/{model_smoke_test,test_topic_corpus,validate_voice_pack,local_preview}.mjs`, `docs/TESTING.md`
- Setup docs: `CLOUD_README.md`, `docs/QUICK_SETUP_GUIDE.md`, `docs/SUPABASE_SETUP.md`, `docs/TESTING.md`
- Config / handover: `.env.example` (placeholders only; copy to `.env.local` for local `vercel dev`), `.gitignore`, `.vercelignore`, `tools/local_preview.mjs`

Removed or kept local-only (ignored, not in GitHub and not deployed): stale local tools, build-only generators, old READMEs, generated manifests, the `Extra/` notes and archives (including the unrelated MailPulse report), `.vscode/` settings, `Bells_Branding/` PDF, the old `docs/CLOUD_VS_LOCAL.docx` (v191 comparison), the `bells-logo-animation.html` prototype, unused `bells-qr.png`, `docs/key.txt`, `character-head.png` and editor workspace files.
