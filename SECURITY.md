# Sicurezza di Radar

Radar è un sito personale con dati privati (spese, investimenti, agenda) e un repo **pubblico**.
Questa è la checklist dei 27 controlli (Security Pass), aggiornata il 21/12/2026. La stessa lista,
come dati, è in `lib/sicurezza/security-pass.ts`: un test le tiene allineate.

## Segnalare un problema

Non aprire una issue pubblica: scrivi a Lorenzo dal modulo contatti del sito.

## Checklist

| # | Controllo | Stato | Dove | id |
|---|---|---|---|---|
| 1 | Segreti solo nelle variabili d'ambiente | ✅ fatto | .gitignore (.env*), .env.example senza valori | `segreti-fuori-dal-codice` |
| 2 | Nessuna chiave nella cronologia di Git | ✅ fatto | gitleaks su 1118 commit (21/12/2026): nessun ritrovamento | `cronologia-pulita` |
| 3 | Scansione dei segreti su ogni PR | ✅ fatto | .github/workflows/gitleaks.yml | `scansione-continua` |
| 4 | Chiave service role solo lato server | ✅ fatto | lib/supabase/admin.ts (server-only) | `service-role-server` |
| 5 | RLS attiva su ogni tabella, default-deny | ✅ fatto | supabase/*.sql | `rls-tabelle` |
| 6 | Ruoli anon/authenticated senza accesso a tabelle e viste private | ✅ fatto | supabase/037_accessi_ruoli_api.sql (eseguita il 21/12/2026), test migration-viste | `privilegi-anon` |
| 7 | Registrazione di nuovi utenti disattivata | ⏳ da fare | Supabase > Authentication (impostazione manuale) | `registrazioni-chiuse` |
| 8 | Sessione verificata sul server a ogni richiesta | ✅ fatto | lib/supabase/dal.ts getUser(), proxy.ts | `auth-sul-server` |
| 9 | Area privata e API riservate al proprietario | ✅ fatto | requireUser()/isOwner(), lib/supabase/proxy.ts | `solo-proprietario` |
| 10 | Identità mai letta da header della richiesta | ✅ fatto | lib/supabase/proxy.ts, test proxy-matcher | `identita-da-sessione` |
| 11 | Login, reset e contatti protetti da Turnstile | ✅ fatto | lib/turnstile.ts | `anti-bot` |
| 12 | Rate limit condiviso fra le istanze | ✅ fatto | supabase/036_rate_limit.sql, lib/rate-limit-condiviso.ts | `rate-limit` |
| 13 | Avviso su tentativi di login sospetti | ✅ fatto | app/login/actions.ts (email + push) | `alert-login` |
| 14 | Reset password con link a scadenza | ✅ fatto | app/login/recupera-password, app/reset-password | `reset-password` |
| 15 | Secondo fattore (MFA) | ➖ non applicabile | Scelta di Lorenzo: Turnstile + alert al posto del TOTP | `mfa` |
| 16 | Webhook verificati con secret a tempo costante | ✅ fatto | lib/telegram/auth.ts, lib/cron/auth.ts | `webhook-firmati` |
| 17 | Cron rifiutati senza CRON_SECRET (fail-closed) | ✅ fatto | lib/cron/auth.ts, test su ogni route di vercel.json | `cron-protetti` |
| 18 | Input validato sul server, importi e date ricontrollati | ✅ fatto | lib/validazione/, parser degli import, controlli nelle route | `validazione-server` |
| 19 | Testo di AI, utenti e import mostrato come testo | ✅ fatto | lib/sicurezza/html-grezzo.test.ts | `output-testo` |
| 20 | HTML scritto dall'utente ripulito prima di mostrarlo | ➖ non applicabile | Note del giorno tolte il 22/12/2026: nessun HTML dell'utente resta nell'app | `html-ripulito` |
| 21 | HSTS, nosniff, frame-ancestors, Referrer e Permissions-Policy | ✅ fatto | next.config.ts | `header-sicurezza` |
| 22 | CSP con script-src e nonce | ⏳ da fare | In parte: script solo dal sito e da Turnstile (next.config.ts). Manca il nonce per gli inline, che annullerebbe la cache CDN (Budget Vercel) | `csp-script` |
| 23 | Solo HTTPS | ✅ fatto | Vercel + HSTS preload | `https` |
| 24 | Aggiornamenti automatici delle dipendenze | ✅ fatto | .github/dependabot.yml (mensile, raggruppato) | `dipendenze-aggiornate` |
| 25 | Vulnerabilità alte o critiche bloccano la PR | ✅ fatto | .github/scripts/audit.mjs in ci.yml | `audit-ci` |
| 26 | Nessun dato privato in public/, log o artifact | ✅ fatto | public/ controllata, collaudo senza screenshot, log senza valori | `file-pubblici` |
| 27 | Test automatici sui controlli di sicurezza | ✅ fatto | npm test (rate limit, cron, Telegram, HTML, proxy) | `test-sicurezza` |

## Regole per chi scrive codice qui

- Mai un segreto nel repo, nei log, nelle PR o nei commit. Una chiave finita in un commit va **revocata e
  rigenerata**, non basta cancellarla: la cronologia resta pubblica. gitleaks blocca la PR.
- Route nuova in `/api/*`: protetta dal proxy per default. Se deve essere pubblica o a secret va in
  `API_AUTONOME` con il controllo nella route.
- Input dal client: si valida sul server (tipi, importi, date, lunghezze), mai fidandosi del browser.
- Testo che arriva da fuori (Groq, Telegram, import, database): si mostra come testo. Niente
  `dangerouslySetInnerHTML` fuori dai punti elencati in `lib/sicurezza/html-grezzo.test.ts`.
- Migration con tabelle o funzioni nuove: RLS attiva, `revoke` da `anon`/`authenticated`, `grant` a
  `service_role`.
- Rate limit: `limiteCondiviso()` di `lib/rate-limit-condiviso.ts`, con una chiave che non contiene dati
  personali in chiaro.
