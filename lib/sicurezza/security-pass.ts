// Security Pass di Radar: i 27 controlli di sicurezza per un'app scritta con
// l'aiuto dell'AI, con lo stato attuale. Stessa lista di SECURITY.md (un test
// controlla che restino allineate). Servirà alla card "Security Pass" della
// home: la card non c'è ancora.

export type StatoControllo = "fatto" | "da-fare" | "non-applicabile";

export type ControlloSicurezza = {
  id: string;
  titolo: string;
  stato: StatoControllo;
  dove: string;
};

export const SECURITY_PASS: readonly ControlloSicurezza[] = [
  { id: "segreti-fuori-dal-codice", titolo: "Segreti solo nelle variabili d'ambiente", stato: "fatto", dove: ".gitignore (.env*), .env.example senza valori" },
  { id: "cronologia-pulita", titolo: "Nessuna chiave nella cronologia di Git", stato: "fatto", dove: "gitleaks su 1118 commit (21/12/2026): nessun ritrovamento" },
  { id: "scansione-continua", titolo: "Scansione dei segreti su ogni PR", stato: "fatto", dove: ".github/workflows/gitleaks.yml" },
  { id: "service-role-server", titolo: "Chiave service role solo lato server", stato: "fatto", dove: "lib/supabase/admin.ts (server-only)" },
  { id: "rls-tabelle", titolo: "RLS attiva su ogni tabella, default-deny", stato: "fatto", dove: "supabase/*.sql" },
  { id: "privilegi-anon", titolo: "Ruoli anon/authenticated senza accesso a tabelle e viste private", stato: "fatto", dove: "supabase/037_accessi_ruoli_api.sql (eseguita il 21/12/2026), test migration-viste" },
  { id: "registrazioni-chiuse", titolo: "Registrazione di nuovi utenti disattivata", stato: "da-fare", dove: "Supabase > Authentication (impostazione manuale)" },
  { id: "auth-sul-server", titolo: "Sessione verificata sul server a ogni richiesta", stato: "fatto", dove: "lib/supabase/dal.ts getUser(), proxy.ts" },
  { id: "solo-proprietario", titolo: "Area privata e API riservate al proprietario", stato: "fatto", dove: "requireUser()/isOwner(), lib/supabase/proxy.ts" },
  { id: "identita-da-sessione", titolo: "Identità mai letta da header della richiesta", stato: "fatto", dove: "lib/supabase/proxy.ts, test proxy-matcher" },
  { id: "anti-bot", titolo: "Login, reset e contatti protetti da Turnstile", stato: "fatto", dove: "lib/turnstile.ts" },
  { id: "rate-limit", titolo: "Rate limit condiviso fra le istanze", stato: "fatto", dove: "supabase/036_rate_limit.sql, lib/rate-limit-condiviso.ts" },
  { id: "alert-login", titolo: "Avviso su tentativi di login sospetti", stato: "fatto", dove: "app/login/actions.ts (email + push)" },
  { id: "reset-password", titolo: "Reset password con link a scadenza", stato: "fatto", dove: "app/login/recupera-password, app/reset-password" },
  { id: "mfa", titolo: "Secondo fattore (MFA)", stato: "non-applicabile", dove: "Scelta di Lorenzo: Turnstile + alert al posto del TOTP" },
  { id: "webhook-firmati", titolo: "Webhook verificati con secret a tempo costante", stato: "fatto", dove: "lib/telegram/auth.ts, lib/cron/auth.ts" },
  { id: "cron-protetti", titolo: "Cron rifiutati senza CRON_SECRET (fail-closed)", stato: "fatto", dove: "lib/cron/auth.ts, test su ogni route di vercel.json" },
  { id: "validazione-server", titolo: "Input validato sul server, importi e date ricontrollati", stato: "fatto", dove: "lib/validazione/, parser degli import, controlli nelle route" },
  { id: "output-testo", titolo: "Testo di AI, utenti e import mostrato come testo", stato: "fatto", dove: "lib/sicurezza/html-grezzo.test.ts" },
  { id: "html-ripulito", titolo: "HTML scritto dall'utente ripulito prima di mostrarlo", stato: "non-applicabile", dove: "Note del giorno tolte il 22/12/2026: nessun HTML dell'utente resta nell'app" },
  { id: "header-sicurezza", titolo: "HSTS, nosniff, frame-ancestors, Referrer e Permissions-Policy", stato: "fatto", dove: "next.config.ts" },
  { id: "csp-script", titolo: "CSP con script-src e nonce", stato: "da-fare", dove: "In parte: script solo dal sito e da Turnstile (next.config.ts). Manca il nonce per gli inline, che annullerebbe la cache CDN (Budget Vercel)" },
  { id: "https", titolo: "Solo HTTPS", stato: "fatto", dove: "Vercel + HSTS preload" },
  { id: "dipendenze-aggiornate", titolo: "Aggiornamenti automatici delle dipendenze", stato: "fatto", dove: ".github/dependabot.yml (mensile, raggruppato)" },
  { id: "audit-ci", titolo: "Vulnerabilità alte o critiche bloccano la PR", stato: "fatto", dove: ".github/scripts/audit.mjs in ci.yml" },
  { id: "file-pubblici", titolo: "Nessun dato privato in public/, log o artifact", stato: "fatto", dove: "public/ controllata, collaudo senza screenshot, log senza valori" },
  { id: "test-sicurezza", titolo: "Test automatici sui controlli di sicurezza", stato: "fatto", dove: "npm test (rate limit, cron, Telegram, HTML, proxy)" },
];
