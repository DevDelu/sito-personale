# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Cosa è questo progetto

Sito personale con area pubblica (portfolio bilingue IT/EN, in arrivo) e area privata a singolo
utente (Lorenzo): spese, investimenti, carte, allenamenti, agenda, quiz pubblico in homepage.
Next.js (App Router) + Supabase + Vercel.

## Comandi

```bash
npm install       # setup
npm run dev        # dev server, http://localhost:3000
npm run build       # build produzione
npm run start       # avvia build produzione
npm run lint         # eslint (eslint-config-next core-web-vitals + typescript)
npm test            # unit test node:test su lib/**/*.test.ts e .github/scripts/*.test.mjs (Node 22, nessun runner)
npm run check:fb-aree  # ogni pagina privata ha aree di feedback, tutte presenti in lib/feedback/aree.ts
npm run analizza:bundle  # analizzatore del bundle (Turbopack, interfaccia web locale): cosa pesa nel JS, mai in CI
npm run test:e2e    # collaudatore Playwright sul sito vero col tester in sola lettura (vedi tests/e2e/README.md)
```

Gli unit test importano con estensione `.ts` (serve a Node), da qui `allowImportingTsExtensions` in
`tsconfig.json`. Il collaudatore (`tests/e2e/`, `.github/workflows/collaudo.yml`) parte solo a mano
(Actions → collaudo → Run workflow, vedi "Budget Vercel"); entra come tester con `signInWithPassword` via `@supabase/ssr` (niente form di
login, che ha Turnstile). Vede dati reali in un repo pubblico: **mai** screenshot/video/trace o
report caricati come artifact, e asserzioni solo strutturali. Pagina privata nuova → aggiungila a
`PAGINE` in `tests/e2e/pagine.spec.ts`; bug corretto → test che fallisce prima e passa dopo.

Setup Supabase locale: crea un progetto free su supabase.com, esegui **in ordine** tutte le
migration in `supabase/` (numerate, partendo da `schema.sql`), crea manualmente l'utente in
Authentication > Users (nessun flusso di registrazione pubblico), copia `.env.example` in
`.env.local` e compila le variabili (vedi i commenti in `.env.example` per cosa serve ognuna:
Supabase, `OWNER_EMAIL`, `CRON_SECRET`, Resend per le email, Turnstile anti-bot).

**Migration con tabelle nuove (da 036 in poi)**: Supabase non espone più in automatico le tabelle nuove ai
ruoli API (changelog 45329), quindi la migration deve includere `grant select, insert, update, delete on
<tabella> to service_role;` (e `authenticated` solo se il client la legge). Senza, errore 42501 anche con RLS
giusta. `lib/supabase/migration-grant.test.ts` lo verifica in `npm test`.

## Budget Vercel (piano Hobby, regole fisse)

Nov 2026 il sito è andato in pausa per un mese: Fluid Active CPU al 106% delle 4 ore gratuite, più CDN
Requests (1 milione) e Function Storage (10 GB) al 100%. Causa: collaudi e agenti automatici sul sito
vero, anteprime Vercel a ogni push degli agenti. Da allora:

- **Nessun workflow con `schedule`** e nessuno che parta a ogni deploy (`deployment_status`), tranne
  `feedback-deploy.yml`; `.github/scripts/budget-vercel.test.mjs` (in `npm test`) lo verifica. Un trigger
  automatico nuovo solo con l'ok di Lorenzo, aggiunto a `CONSENTITI` con il motivo.
- **Mai la produzione o le anteprime come ambiente di test** per agenti o collaudi automatici:
  niente `lorenzo-de-luca.com` né `*.vercel.app` nei workflow.
- **Anteprime saltate** per i branch `agente/*`, `agenti/*`, `dependabot/*`, `docs/*`, `feedback/*`,
  `issue/*`, `claude/*` e per i commit che toccano solo `.github/`, `.claude/`, `docs/`, `tests/`, `*.md`
  (`scripts/vercel-ignore.sh`, `ignoreCommand` in `vercel.json`). `main` si builda sempre. Un'anteprima per
  una PR di un agente si ottiene rinominando il branch (es. `feat/...`).
- **Niente polling** sotto i 5 minuti dalle pagine: aggiornamento all'apertura, al focus o a mano.
- **Ogni chiamata esterna nuova in una pagina ha una cache** (`revalidate` o una soglia come i 15 minuti
  dei prezzi investimenti).
- Nessun cron Vercel nuovo: se serve qualcosa di programmato, GitHub Actions su `workflow_dispatch` o
  Supabase, con l'ok di Lorenzo.

## Sicurezza (Security Pass)

Checklist dei 27 controlli e regole in `SECURITY.md` (stessi dati in `lib/sicurezza/security-pass.ts`).
In breve: gitleaks blocca le PR con segreti (`.github/workflows/gitleaks.yml`); `npm audit` alte/critiche
blocca la CI (`.github/scripts/audit.mjs`, eccezioni motivate lì); rate limit **condiviso** su Supabase
(`limiteCondiviso()` in `lib/rate-limit-condiviso.ts`, tabella e funzione in `036_rate_limit.sql`, chiave
hashata, ripiego in memoria se Supabase non risponde) per login, reset, contatti, assistente e Telegram;
`dangerouslySetInnerHTML` solo nei punti di
`lib/sicurezza/html-grezzo.test.ts`; conferme di import e azioni in blocco validate in `lib/validazione/`.
I ruoli `anon`/`authenticated` non hanno accesso a nulla tranne `quiz_leaderboard` (`037_accessi_ruoli_api.sql`):
viste nuove con `security_invoker = true` (test `migration-viste`), funzioni nuove con `revoke execute ... from public, anon, authenticated`.

## Architettura

### Routing: `proxy.ts`, non `middleware.ts`

Questo progetto usa Next.js 16, dove il middleware è stato rinominato **proxy** —
`proxy.ts` in root (non `middleware.ts`) esporta una funzione `proxy()`, non `middleware()`.
Tienilo a mente prima di toccare routing/auth: cercare `middleware.ts` o la funzione
`middleware()` in questa repo non troverà nulla.

`proxy.ts` fa da router tra due sistemi:
- Rotte **non localizzate** (`/spese`, `/investimenti`, `/carte`, `/allenamenti`, `/agenda`,
  `/alimentazione`, `/impostazioni`, `/altro`, `/feedback`, `/login`, `/api/*`) → gestite da
  `updateSession()` in `lib/supabase/proxy.ts` (refresh sessione
  Supabase).
- Anche `/login/recupera-password`, `/auth/callback` e `/reset-password` sono non localizzate
  (`UNLOCALIZED_EXACT_ROUTES`). **Gotcha**: una pagina fuori da `app/[locale]/` non elencata in
  `UNLOCALIZED_*` riceve 404 da `next-intl`; il recupero password era rotto per questo (test e2e
  `tests/e2e/recupero-password.spec.ts`).
- Tutto il resto (area pubblica sotto `app/[locale]/`) → middleware `next-intl` per il routing
  bilingue.

### Auth e autorizzazione a due livelli

- **Autenticato** (`getUser()` in `lib/supabase/dal.ts`): qualunque sessione Supabase valida,
  incluso chi ha fatto login Google solo per il quiz pubblico in homepage.
- **Owner** (`requireUser()` in `lib/supabase/dal.ts` + `isOwner()` in `lib/supabase/owner.ts`):
  confronta l'email della sessione con `OWNER_EMAIL`. Tutta l'area privata (`app/(private)/*`)
  chiama `requireUser()` nel layout, non solo un controllo "loggato" — altrimenti un giocatore
  del quiz con login Google otterrebbe accesso alle pagine private.
  `isOwner()` è in un file separato senza `import "server-only"` perché è condiviso sia da
  `dal.ts` (Server Component/Action) sia da `proxy.ts` (edge runtime).
- **API private: controllo centrale nel proxy** (`updateSession()` in `lib/supabase/proxy.ts`):
  ogni `/api/*` richiede l'owner, tranne `API_AUTONOME` (quiz multi-utente, cron e
  `/api/feedback/agente` con secret Bearer verificato nella route). Una route nuova è quindi
  protetta di default; se deve essere pubblica o a secret va aggiunta ad `API_AUTONOME`. Prima
  molte route controllavano solo `getUser()`, cioè qualunque sessione (anche un giocatore del quiz).
- **Identità solo dalla sessione**: `getUser()` verifica sempre la sessione con Supabase Auth (una volta
  per render, `cache()`), mai da header della richiesta. API e prefissi privati hanno anche una voce
  `"/<prefisso>/:path*"` nel matcher di `proxy.ts`: un prefisso nuovo va aggiunto pure lì.
- **Tester in sola lettura** (`isTester()`, env `TESTER_EMAIL`): l'utente degli agenti notturni.
  Apre tutte le pagine private (`requireUser()` lo accetta) e fa GET sulle API, ma il proxy rifiuta
  ogni sua richiesta non GET/HEAD (Server Action comprese) e le rotte in `API_VIETATE_AL_TESTER`
  (OAuth Google, lettura email). Le Server Action usano `requireWriter()` (solo owner) come
  seconda barriera: nelle action nuove usa sempre `requireWriter()`, non `requireUser()`.

### i18n

`i18n/routing.ts` definisce le locale (`it` default, `en`) con `next-intl`, prefisso URL
`as-needed` (IT senza prefisso, EN con `/en`). Solo l'area pubblica sotto `app/[locale]/` è
localizzata; l'area privata e le route elencate in `UNLOCALIZED_PREFIXES`/`UNLOCALIZED_EXACT_ROUTES`
in `proxy.ts` restano fuori dal routing next-intl.

Le pagine pubbliche hanno metadata tradotti (title, description, Open Graph/Twitter), `hreflang`
IT/EN/x-default e un JSON-LD `Person` in homepage: una pagina pubblica nuova li deve avere.

### Struttura per dominio

`app/(private)/<dominio>`, `components/<dominio>/`, `hooks/use<Dominio>Mutations.ts`,
`lib/<dominio>/{queries,types}.ts`, `app/api/<dominio>/` seguono lo stesso pattern per ogni
dominio (spese, investimenti, carte, allenamento, agenda, quiz). Le query/scritture verso
Supabase vivono in `lib/<dominio>/queries.ts`, mai inline nei componenti.

### Altre convenzioni recenti

- Portfolio: animazioni allo scroll solo CSS scroll-driven (nessuna libreria); le sette sfere del
  drago nascoste in home sono un easter egg, restano nel padding in fondo alle sezioni.
- Mobile: tocco aptico da `lib/haptics.ts` (pressione lunga, serie, pasto; spegnibile da Impostazioni);
  `PullToRefresh` nel layout privato; `app/(private)/error.tsx` è l'errore dell'area privata. Un nuovo
  importo o prezzo va nascosto anche nelle etichette `aria-label` in modalità discreta.
- Pagine pubbliche: niente cookie né `cookies()` (HTML cacheabile dalla CDN): la classifica usa
  `lib/supabase/anon.ts`, `NEXT_LOCALE` è disattivato. Header in `next.config.ts`: CSP con `script-src`
  dal solo sito e da Turnstile (uno script esterno nuovo va aggiunto lì; inline ammessi, servirebbero nonce), COOP, camera alla stessa origine.
- Una lettura va fatta con GET: il tester in sola lettura riceve 403 su ogni POST (lo storico prezzi
  delle carte era un POST).
- Quiz: le domande estratte rispondono `Cache-Control: no-store`; il tempo inviato è normalizzato
  prima di entrare in classifica.
- `/oggi` è la **home dell'area privata**: l'app installata si apre sempre lì (`components/shell/AvvioSullaHome.tsx`,
  regole in `lib/shell/avvio.ts`: a ogni lancio e al ritorno dopo 30 minuti in background, tranne notifiche, che il service
  worker segna con `#da-notifica`, e sessioni di allenamento). Login, reset password, `/login` da loggato e `start_url` della PWA
  portano qui; prima pillola della navigazione) in stile life planner, dal prototipo "Radar home giornata" (20/12/2026):
  cielo che cambia da solo col sole vero (`altezzaSole()`, nessuna scelta manuale) e segue il tema (panna o nero, colori `--hero-*` in `giornata.module.css`); nel saluto solo le spese di oggi e la curiosità (mai un numero già nei riquadri); riquadri in quest'ordine: spese di oggi, mese, portafoglio, kcal, passi, sonno, allenamento
  (sotto il saluto una curiosità che cambia ogni ora o toccandola, `lib/oggi/curiosita.ts`, testata: solo dati già letti; l'orologio sta al centro dello spazio che resta: su telefono la card ha altezza fissa e, se il testo cresce, si stringe l'orologio;
  Sonno e Passi aprono la loro scheda in Salute, `/oggi/salute#sonno`; il portafoglio ha solo una lineetta), ultimi movimenti (tutta la card apre
  Spese) e "La tua giornata" (tutta la card apre l'Agenda: impegno di adesso o il prossimo, linea delle ore, cosa arriva nei prossimi 7 giorni). Niente
  statistiche, "ore piene" né grafico del portafoglio (tolti il 23/12/2026). Solo dati veri, logica pura in `lib/oggi/giornata.ts`
  (testata), ogni lettura in `Promise.allSettled` con "non disponibile"; nessuna chiamata esterna (prezzi già
  salvati). Numeri grandi in serif di sistema (`ui-serif`/New York), nessun font scaricato. Questa direzione
  sostituisce le scelte del 16/12 sulla home (solo tema chiaro, niente illustrazioni).
- Sezioni della home (pillole in alto, `NavGiornata`): Oggi, Spese, Investimenti, `/oggi/salute` (bicchiere d'acqua che si riempie, creatina: una dose al giorno, `DOSE_CREATINA_G`, tabella `creatina_giorni`, migration `051_creatina.sql`, integratori: vitamine, magnesio, Massigen, regole in `statoIntegratori()`, tabella `integratori_giorni`, migration `053_integratori.sql`,
  passi, sonno, battito; settimana di allenamento e peso tolti il 24/12/2026: stanno in Allenamenti e Alimentazione), `/oggi/collezione` (unica pagina delle carte dal 24/12/2026: podio delle tre più care, senza titolo, poi tutte le carte; `/carte` porta qui, `/carte/nuova` resta) e
  `/oggi/diario` (prima "Com'è andata oggi?" con cinque faccine animate, `Faccia.tsx`, che si salvano al tocco, e la nota; poi l'anno in pixel; in fondo quante giornate per umore; serie e giorni senza spese tolti il 24/12/2026). Obiettivi tolti il 23/12/2026 (le tabelle `obiettivi` e
  `obiettivi_tappe` restano, solo nel backup). Tabelle `diario`, `acqua_giorni` (`042_vita.sql`); logica pura in `lib/oggi/vita.ts`. La card "Chiudi la giornata" in home è stata tolta il 23/12/2026.
- **Agenda** (22/12/2026) sul modello di Google Calendar: la barra "Aggiungi al volo" è stata tolta il 24/12/2026 e "Oggi" compare solo se si guarda un altro periodo; clic su un riquadro = `NuovoEventoRapido`, trascinando si sceglie la
  durata, clic su un evento = `DettaglioEvento`; anche su telefono il primo tocco su un giorno crea. **Gotcha iOS**: dopo il tocco arrivano i clic di compatibilità nello stesso punto, `Riquadro` li ignora (altrimenti si richiude subito). Calendario prima, "Da fare" sotto. In vista Mese i titoli stanno nelle celle, tenui (`--ev` = colore dell'evento), anche su telefono (11px, eccezione voluta). Creando o modificando, l'evento parte **subito** per Google (`inviaSubitoAGoogle()`, id Google = uuid senza trattini, quindi mai doppio); aprendo l'Agenda si scaricano le novità se l'ultima sync ha più di 15 minuti (`SyncAllApertura`). I mesi fuori da
  quello corrente arrivano da `GET /api/agenda/eventi`. I compleanni sono eventi calcolati (`lib/agenda/compleanni-calendario.ts`,
  id `compleanno:…`) e la sync li copia su Google come eventi annuali con id deciso da Radar (`compleanni-google.ts`, colonna
  `google_il`); al ritorno si riconoscono da `extendedProperties.private.radarCompleanno` e si saltano.
- **Garmin** (`lib/garmin/`, migration `048_salute_ricorrenti.sql`): Personal API ufficiale, sola lettura. La chiave si incolla in `/altro/collegamenti`, si prova
  con Garmin e si salva cifrata in `garmin_collegamento`; ogni volta si scambia con un token di 24 ore. Tre letture (passi, sonno, riepilogo) finiscono
  in `salute_giorni`: di notte alle 3:30 (`avvisi_tick()`) e aprendo Salute se è passata un'ora (il sonno arriva al mattino). `prova` = orologio
  prestato: scollegando si cancellano i dati. Campo mancante = null, mai zero (`dati.ts`, testato).
- **Chiavi e collegamenti** (`/altro/collegamenti`, 24/12/2026, scelta di Lorenzo): chiavi e accessi si inseriscono, rinnovano e tolgono **solo** lì (Garmin,
  Google; in futuro Strava), mai nelle sezioni, che al massimo hanno un link quando qualcosa è da collegare o scaduto. Una chiave nuova si prova col servizio e si
  salva cifrata (`encryptToken()`); alla pagina va solo lo stato. Le chiavi del sito (Groq, Telegram, CoinGecko) restano su Vercel: lì si vede solo se ci sono.
- **Buste paga** (`/altro/buste-paga`, 24/12/2026, migration `050_buste_paga.sql`): cedolini Zucchetti in PDF letti **nel browser** (`lib/buste-paga/leggi-pdf.ts`),
  senza AI; il file non parte mai. Al server arrivano solo importi e presenze, ricostruiti campo per campo da `validaBusta()`, che rifiuta IBAN e codici fiscali.
  `parser.ts` (posizioni dei testi), `voci.ts` (spiegazioni: un codice nuovo si aggiunge lì) e `controlli.ts` sono puri e testati con un cedolino inventato: **mai un
  dato vero nel repo**. I controlli si rifanno a ogni apertura. Le card (netto, RAL, tasse, ferie, TFR...) vengono da `kpi.ts`, una busta alla volta con le frecce; le note automatiche si calcolano, quelle di Lorenzo stanno in `buste_paga_note`. Il tester apre la pagina ma non vede i dati. Una busta dello stesso mese sostituisce la precedente.
- **Prezzi sempre in euro**: `fetchYahooPrice()`/`fetchYahooHistory()` leggono la valuta da Yahoo e convertono (`lib/investimenti/cambio.ts`,
  cambio `EURUSD=X`); `price_symbol` può quindi essere un simbolo americano (NVDA). Un titolo nuovo scarica da solo lo storico dal
  primo acquisto al primo aggiornamento prezzi. Gruppi e colori dei grafici in `lib/investimenti/gruppi.ts` (azioni separate dagli ETF).
- **Andamento del portafoglio** (`AndamentoPortafoglio`, SVG senza librerie, conti in `lib/investimenti/andamento.ts`, testati): un numero grande, una linea sola all'apertura (Totale, 3 mesi), poi
  i gruppi si accendono dai riquadri con valore e guadagno; trascinando si legge un giorno. Il guadagno esclude gli acquisti (chiavi `acq_*` dei punti, al prezzo del giorno).
- **Allenamento fatto** = almeno una serie, la durata, la sensazione o una nota (`sessioneFatta()`, `getSessioniFatte()`): la sessione nasce aprendo la pagina, quindi
  `getSessioni()` serve solo allo Storico.
- **Alimentazione giorno per giorno** (24/12/2026): `/alimentazione?giorno=AAAA-MM-GG` mostra qualunque giornata (frecce e calendario; la card "Giorni prima" è stata tolta lo stesso giorno); da un giorno
  passato si aggiunge e si modifica in quel giorno. `GraficoMacro` (senza librerie) divide le kcal fra i tre macro su 7 o 30 giorni; le medie contano solo i giorni con pasti
  (`lib/alimentazione/giornate.ts`, testato). BMR e TDEE tolti dalla pagina, il calcolo resta per l'obiettivo. Il peso sta tutto in `CardPeso` (campo di testo
  con `leggiPeso()`: un `type="number"` rifiuta la virgola italiana). Altezza, età, attività e fase (26/12/2026) stanno in `/altro/profilo`,
  con l'anteprima delle kcal: conto unico in `lib/alimentazione/obiettivo.ts` (testato); `salvaProfilo()` non tocca il sesso. Template settimanale spento con `TEMPLATE_ATTIVO`: dati, API e pagina restano.
- **Scheda di allenamento**: serie, ripetizioni e riposo si cambiano nella riga (`CampiEsercizio`), gli esercizi si aggiungono
  cercandoli (`CercaEsercizio`); quali campi mostrare lo decide `lib/allenamento/campi-scheda.ts` (testato).
- **Allenamenti guidati** (2/1/2027, migration `052_allenamenti_guidati.sql`): `schede.tipo` divide allenamento, mobilità, viso e meditazione (gli ultimi due non contano
  in settimana, serie e riepiloghi); un blocco con `giri` è un circuito (giri e pausa stanno su ogni sua riga, si cambiano da `GiriBlocco`), senza `giri` valgono le regole di prima.
  `SessioneGuidata` segue i passi di `creaPassi()` (`lib/allenamento/passi.ts`, testato); ogni serie passa da `useSerieDaSalvare` (coda sul telefono, upsert sull'id: tornando indietro si corregge).
  Le figure animate sono SVG calcolati in `figure.ts` (ossa di lunghezza fissa, appoggi fermi: un movimento nuovo deve passare `figure.test.ts`), i testi del trainer in `consigli.ts`, collegati
  al catalogo **per nome** (`figuraDi()`: un esercizio rinominato va messo in `ALIAS`). Voce del trainer spenta all'inizio (`voce-trainer.ts`). Il ritmo della corda scelto prima di partire non cambia la scheda.
  "Ultima volta" e record sono per esercizio, non per riga di scheda (`getStoricoEsercizi()`).
- Una sezione tolta dai menu si segna `nascosta` in `lib/sidebar-config.ts` (Scuola mercati): le sue pagine leggono ancora da lì.
- Allenamenti: il countdown di preparazione è configurabile (10 secondi se non scelto); gli elenchi
  non scaricano `scheda_snapshot`. Alimentazione: scanner barcode dentro uno `Sheet`.

- **Numeri con decimali** (importi, prezzi, pesi, grammi): mai `type="number"`, che su telefono può rifiutare la virgola italiana. Campo di testo con
  `inputMode="decimal"` e un pattern di `lib/numeri/decimale.ts` (testato, con un controllo che ferma i ritorni indietro); si legge con `leggiDecimale()`.

### Cron job (Vercel)

Tre cron definiti in `vercel.json`, protetti da `CRON_SECRET` (header
`Authorization: Bearer <CRON_SECRET>` — se assente in env, le route rispondono 401 a tutti
(fail-closed, helper unico `rifiutaSeNonCron()` in `lib/cron/auth.ts`, usato da ogni route cron;
una route cron nuova deve chiamarlo; senza `CRON_SECRET` in Production i cron smettono di girare):
- `/api/cron/update-portfolio-prices` — aggiorna prezzi investimenti. Stessa logica
  (`aggiornaPrezzi()` in `lib/investimenti/aggiorna-prezzi.ts`) anche on demand: `/investimenti`
  chiama `POST /api/investimenti/aggiorna-prezzi` all'apertura se l'ultimo aggiornamento ha più
  di 15 minuti (il piano Hobby permette un solo cron al giorno, troppo poco da solo)
- `/api/agenda/cron-sync` — sync agenda Google, notifica via email (Resend) se il refresh token
  è scaduto
- `/api/agenda/note-reminder` — push "Buongiorno" che apre `/oggi` (le note del giorno sono state tolte il 22/12/2026, la tabella `note_giorno` resta): agenda
  di oggi (`lib/agenda/digest.ts`) più pagamenti attesi in scadenza entro 3 giorni o non trovati
  (`lib/oggi/buongiorno.ts`, testato); ogni parte che fallisce resta fuori, nessun push se non c'è nulla

### PWA e notifiche push

Il sito è installabile come PWA (`public/manifest.webmanifest`, `public/sw.js`,
`components/service-worker-register.tsx`). `public/sw.js` è **l'unico service worker del
progetto**: non crearne un secondo, estendere quello esistente (fetch pass-through, nessuna
cache/offline, più i handler `push`/`notificationclick`).

Le notifiche push usano Web Push standard (VAPID, libreria `web-push`), nessun servizio esterno
a pagamento. `lib/push/send.ts` (`sendPushToOwner()`) è **l'unico punto di invio** di tutto il
progetto: qualunque funzionalità futura che debba notificare Lorenzo (reminder pasti, alert
token Google scaduto, digest agenda...) chiama questa funzione, non `web-push` direttamente.
Oltre alla pagina `/impostazioni` (un solo interruttore on/off per dispositivo; la notifica di prova è stata tolta il 22/12/2026), i casi d'uso reali collegati sono i cron
di notifica e l'alert di sicurezza — vedi "Cron notifiche" sotto.

Punti da tenere a mente:
- **Permesso solo da gesto utente**: `Notification.requestPermission()` va chiamato solo dentro
  un handler di click esplicito (`components/push/PushSettings.tsx`), mai all'avvio della pagina
  — Safari/iOS lo bloccherebbero.
- **Titolo mai "Radar"**: iOS scrive da solo "from Radar" sotto il titolo e non si può togliere; il titolo dice di cosa si
  tratta (`lib/push/titoli.test.ts`).
- **Iscrizione che si ripara da sola** (`components/push/PushSempreAttive.tsx`, `lib/push/iscrizione.ts`): a ogni apertura, se il permesso c'è, si
  ricontrolla l'iscrizione e la si rimanda al server (al massimo una volta al giorno). Una nuova da iPhone cancella le vecchie da iPhone: Apple accetta
  gli invii anche a installazioni tolte, e gli avvisi risultavano arrivati senza vedersi (23/12/2026). Permesso perso: avviso al massimo una volta a settimana.
- **Notifica con l'app aperta**: `sw.js` chiede la pagina con `postMessage` (`AvvioSullaHome` risponde), senza ricaricare; `navigate()` è la riserva.
- **Ogni push deve mostrare una notifica**: su iOS un push che non chiama
  `showNotification()` porta il sistema a revocare la subscription. Il handler `push` in
  `public/sw.js` chiama sempre `showNotification()`, anche a scopo di test.
- **Env var VAPID** (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` —
  quest'ultima fallback a `mailto:` + `AGENDA_ALERT_EMAIL` se assente, vedi `.env.example`):
  generate con `npx web-push generate-vapid-keys`. Se mancano (o manca la tabella
  `push_subscriptions`, migration `030_push_subscriptions.sql`), `sendPushToOwner()` restituisce
  `{ ok: false, reason: ... }` invece di lanciare — build, altre pagine e le route
  `app/api/push/*` restano funzionanti, la UI in `/impostazioni` mostra "non configurato".
- **Badge sull'icona**: `public/sw.js` chiama `setAppBadge` dopo ogni push (numero di notifiche in attesa), `ServiceWorkerRegister` lo azzera in primo piano; API assente = nessun effetto.
- **Owner-only**: tutte le route `app/api/push/*` controllano `getUser()` **+**
  `isOwner(user.email)`, non solo la sessione — un giocatore del quiz con login Google ha
  comunque una sessione Supabase valida (vedi sopra). `runtime = "nodejs"` obbligatorio (web-push
  non gira su Edge).

#### Cron notifiche

Cinque cron in più (`vercel.json`), oltre ai tre di "Cron job" sopra, agganciati a
`sendPushToOwner()` (più un push non-cron sul login sospetto). Stesso pattern
`CRON_SECRET`/`Authorization: Bearer` delle altre route cron: se `CRON_SECRET` non è impostata
rispondono 401 (fail-closed, vedi sopra).

Singolo utente (Lorenzo è l'unico owner): nessun filtro `user_id` nelle query di questi cron,
stesso principio già usato da `sendPushToOwner()`.

- **Promemoria dei pasti** (cinque, uno per momento, voluti da Lorenzo dic 2026): `colazione` `30 7`, `spuntino-mattina`
  `0 10`, `pranzo-non-loggato` `30 12`, `spuntino-pomeriggio` `0 15`, `cena-non-loggata` `30 19` (UTC; in inverno 8:30,
  11, 13:30, 16, 20:30 italiane). Gestore unico `gestisciPromemoriaPasto()` in `lib/alimentazione/promemoria.ts`: push solo
  se il promemoria è acceso (tabella `promemoria_pasti`, interruttori in Impostazioni, migration 043; senza tabella tutti
  accesi) e il pasto manca (gli spuntini si distinguono dall'ora di registrazione, prima/dopo le 14). Testi in
  `MOMENTI_PROMEMORIA` (`lib/alimentazione/pasto-assistente.ts`); la notifica apre `/alimentazione`.
- `/api/cron/alimentazione/kcal-soglia` — `0 21 * * *` (≈23:00 Italia). Confronta le kcal
  loggate oggi con il target TDEE (`getRiepilogoTdee()`): push solo se lo scarto supera il 20%
  del target (costante `SOGLIA_SCOSTAMENTO_PERCENTUALE` in cima al file, non env). Zero pasti
  loggati oggi → nessun push (già coperto dai due promemoria pasto sopra, evita doppioni).
- `/api/cron/spese/promemoria-csv` — `0 16 * * 0`, domenica (≈18:00 Italia). Promemoria per
  l'upload CSV: non parte se l'ultimo import (`spese.created_at` con fonte diversa da `manuale` e
  `assistente`) è di 3 giorni o meno, `lib/spese/ultimo-import.ts`; se la lettura fallisce parte
  comunque. Lo stesso dato alimenta la riga "Ultimo caricamento" nella panoramica Spese.
- **Alert push login sospetto** (`app/login/actions.ts`, `inviaAvvisoTentativiSospetti`): non è
  un cron. Quando scatta il rate-limit del login, subito dopo l'email via Resend già esistente
  parte anche `sendPushToOwner()` con lo stesso IP nel corpo. Stessa finestra/deduplica
  dell'email (una notifica ogni 15 minuti, non una per tentativo bloccato).

#### Avvisi (Supabase, non Vercel)

Migration `044_avvisi_compleanni.sql`, voluti da Lorenzo il 22/12/2026. `pg_cron` esegue ogni 5 minuti `avvisi_tick()`
**dentro Supabase**; solo se c'è qualcosa da mandare chiama `POST /api/cron/avvisi` via `pg_net` (senza avvisi, zero CPU
su Vercel). Orari italiani veri, ora legale compresa. Autenticazione: `rifiutaSeNonAvvisi()` (`lib/avvisi/queries.ts`),
chiave generata nel database (`avvisi_chiave`) oppure `CRON_SECRET` per le prove a mano. Doppioni evitati da
`avvisi_inviati` (chiave unica). Interruttori e soglie in Impostazioni → Altri avvisi (`avvisi_impostazioni`).

- `eventi`: eventi con orario entro l'anticipo scelto (15/30/60 minuti o un giorno). Quelli aggiunti da Google contano
  solo dopo una sincronizzazione (di notte o aprendo l'Agenda).
- `giornata` (9:00): compleanni un mese prima, due settimane prima (regalo) e il giorno stesso; pesata del mese il 1, 3 e
  7 se manca. L'avviso "budget quasi finito" è stato tolto il 22/12/2026, il budget intero il 23/12.
- `apertura` e `prezzi` (migration `045_borsa_regali_recap.sql`): seguono l'orario di **New York** (`America/New_York`, quindi
  15:35 italiane, 14:35 quando l'ora legale non coincide) e la tabella `borsa_usa_giorni` (festività e chiusure anticipate
  NYSE fino al 2028: **aggiungere gli anni nuovi**). A borsa aperta un controllo all'ora più uno alla chiusura; a borsa chiusa
  restano 17:45 e 22:15 per le cripto. Ogni titolo si segnala una volta al giorno.
- `diario` (23:00, migration `047_ricorrenti_eventi_diario.sql`): "Segna com'è andata la tua giornata" con impegni, spese e kcal di oggi; apre
  `/oggi/diario?giorno=…`. Non parte solo se ci sono già umore **e** nota (segnata a metà giornata, la sera si completa).
- `settimana` (domenica 19:00): recap **solo per email** (Resend, `AGENDA_ALERT_EMAIL`), mai push. Testi e consigli puri in
  `lib/avvisi/settimana.ts` (testati), dati in `settimana-dati.ts`; sfondo nero su ogni tabella e cella. Se l'invio fallisce
  si libera la chiave e il giro riprova entro le 20. L'interruttore usa la colonna `consiglio`.
- Spese insolite: non hanno un orario, partono in `after()` dalla conferma dell'import.

Testi e regole puri in `lib/avvisi/messaggi.ts` e `compleanni.ts` (testati), invio in `lib/avvisi/invio.ts`. Se cambia il
dominio va aggiornato l'URL in `avvisi_chiama()`.

Nota sull'ora: i cron Vercel girano in UTC fisso, senza fuso — gli orari sopra sono calcolati
sull'ora legale italiana (CEST, UTC+2); con il passaggio a UTC+1 (fine ottobre) l'orario reale
slitta di un'ora. Accettabile dato che l'imprecisione di schedulazione di Vercel Cron è già di
±59 minuti sul piano Hobby.

### UI mobile (area privata, PWA iOS)

Sotto `768px`, l'area privata ha un aspetto da app iOS nativa invece del sito web adattato
(hamburger + drawer, tabelle a scroll orizzontale). Tutto lo stile nuovo è scoped alla classe
`.app-shell` (sul wrapper di `app/(private)/layout.tsx`, riusata anche da `/login`,
`/login/recupera-password` e `/reset-password`) combinata con `< md`: il sito pubblico e il
layout desktop dell'area privata non cambiano.

- **`html { font-size: 80% }`** (`app/globals.css`, sito pubblico) è riportato al 100% solo
  sotto `768px` quando `.app-shell` è nel DOM (`html:has(.app-shell)`), altrimenti `text-xs`
  risulterebbe ~9,6px reali. Se aggiungi una pagina privata nuova, verificala a 390px e 375px
  cercando overflow orizzontale: eredita l'ingrandimento automaticamente.
- **Scala tipografica iOS** (ora a rem = px reali, vedi sopra): titolo grande 32px bold,
  titolo sezione 22px, corpo/campi 17px, secondario 15px, nota 13px, tab bar 11px. **Nessun
  testo sotto i 12px** tranne le etichette della tab bar.
- **Tap target 44px** su telefono per ogni controllo toccabile (chip, checkbox, pulsanti dei modali,
  link indietro del `PageHeader`): gli agenti li hanno portati a 44px in quasi tutti i moduli, i nuovi
  controlli partono già così. Il titolo di `PageHeader` è un `h1`.
- **Zoom bloccato** (`components/shell/BloccaZoom.tsx`, `touch-action` su `.app-shell`, campi mai sotto 16px): se iOS ingrandisce comunque, si torna alla misura giusta.
- **Fogli fuori dalle card**: il vetro (`backdrop-filter`) di una card tiene dentro i suoi bordi ogni elemento `fixed`; uno `Sheet` va reso accanto alla card, non dentro.
- **Riduci movimento**: `prefers-reduced-motion` disattiva tutte le animazioni d'ingresso (pop-in,
  scale-in, slide-down, count-up, twinkle) e le animazioni dei grafici; una animazione nuova deve rispettarlo.
- **Animazioni** (23/12/2026, scelta di Lorenzo: tante ma leggere): solo CSS con `transform`, `opacity`, `scale`; premendo un comando cambia solo il tono
  (`--app-premuto` in `globals.css`): niente cerchi né rimbalzi al tocco. Quelle continue stanno dentro un contenitore `data-anima` e hanno `animation-play-state: var(--vivo, running)`:
  si fermano mentre si scorre (`components/shell/PausaScorrimento.tsx`). Le card della home non hanno `backdrop-filter` (invisibile su una sfumatura, ma faceva perdere fotogrammi).
- **Modalità discreta** (`components/privacy-toggle.tsx`): sfoca importi di riepiloghi, liste movimenti
  e posizioni; un nuovo importo mostrato in UI va incluso.
- **Vetro con riflessi bordeaux, due temi** (22/12/2026, scelta di Lorenzo): giorno color panna (`#f7f0e3`), notte quasi nera
  con aloni bordeaux. I colori stanno **solo** nei token di `.app-shell` in fondo a `app/globals.css` (compresi `--app-velo`,
  `--app-velo-forte`, `--app-pannello`) e in `--lp-*` di `components/oggi/giornata.module.css`: mai `rgba(255,255,255,…)` o
  `#0a0a0a` nei componenti, in tema giorno spariscono. La striscia di ora e batteria prende il colore
  della pagina (`CimaSchermo`); iOS fissa il suo stile all'installazione. Gli `h2` sono in serif di sistema (`--app-serif`). Il sito pubblico non cambia.
- **Tema automatico** (23/12/2026, scelta di Lorenzo, `lib/shell/tema.ts`, testato): chiaro di giorno, scuro dal tramonto all'alba (sole del Nord Italia,
  nessuna posizione chiesta). Lo decide lo script in testa prima del primo fotogramma, `TemaAutomatico` lo aggiorna ad app aperta. Il pulsante sole/luna
  sta accanto all'occhio (`ComandiTesta`) e vale fino al cambio dopo (`tema-app`). Il sito pubblico tiene la sua scelta (`theme`). Una sezione privata nuova va
  aggiunta a `PERCORSI_APP`.
- **Avvio dell'app** (`AvvioRadar`, `lib/pwa/splash.ts`): iOS sfuma dall'immagine statica alla pagina e nei primi istanti le dà
  un'altezza più corta di 59pt e una safe-area a zero. Per questo il logo si centra su `screen.height` (script in testa), **mai** su `innerHeight` o
  `env()` letti all'avvio (saltava), e resta fermo 0,4 s, identico all'immagine statica, prima di animarsi. La scritta è fatta di tracciati
  (`scritta-radar.ts`), non del font, che arrivava dopo. L'eventuale spazio sopra la pagina si misura ad avvio finito e vale dalla volta dopo. Se cambi icona, scritta o colori, cambia **insieme** immagini statiche e animazione.
- **Desktop**: niente barra in alto né pillole. Nascondi importi, giorno/notte, area pubblica ed esci sono in fondo alla
  barra laterale. Le classi `md:hidden` non bastano su elementi con uno stile dei moduli CSS (vincono i moduli).
- **Font di sistema** (`-apple-system, "SF Pro Text", system-ui`) sostituisce
  Fraunces/Space Grotesk/JetBrains Mono solo dentro `.app-shell`: scelta voluta per il
  feeling nativo, non estenderla al sito pubblico o al desktop.
- **Niente tab bar** (dic 2026, scelta di Lorenzo): su telefono la navigazione sono le **pillole in alto**
  (`components/oggi/NavGiornata.tsx`: Oggi, Agenda, Spese, Investimenti, Alimentazione, Allenamenti, Salute, Diario, Collezione, Altro; ordine del 26/12/2026: giornata, soldi, corpo, resto, uguale nella barra laterale e in `/altro`),
  che `PageHeader` mostra **sopra** il titolo in ogni pagina, sempre alla stessa altezza (24/12/2026: sotto il titolo si spostavano cambiando sezione), e la home Oggi nella sua barra; le
  sottopagine hanno in più il chevron indietro. Niente resta fermo in alto scorrendo (23/12/2026): la testata scorre via e in cima gli aloni sfumano nella tinta piena, uguale
  alla striscia di ora e batteria. **Gotcha iOS 26**: `theme-color` non conta più nell'app installata; senza un elemento fisso, largo e opaco in cima iOS ci mette un velo scuro.
  Lo è `CimaSchermo` (`.app-cima`, invisibile: `background-clip: text`). Niente `apple-mobile-web-app-status-bar-style` (deprecato, WebKit 317153). L'assistente si apre dal pulsante rotondo **Parla** in basso a destra
  (`components/shell/ParlaFlottante.tsx`, nascosto in `/allenamenti/sessione/*`). `--app-tabbar-height` (64px) resta lo
  spazio riservato al pulsante: FAB, toast e avvisi stanno sopra. **Niente pulsanti secondari** sotto le pillole
  (24/12/2026, scelta di Lorenzo): niente Overview/Gestione/Importa, né sottovoci nella barra laterale. L'elenco completo si apre dalla card giusta (`Vedi tutti` nei movimenti di
  Spese, `Gestisci` nelle Posizioni); tutti i pasti, importazioni, schede, storico, compleanni, profilo, impostazioni e chiavi vivono in `/altro`, anche su desktop.
  Nella stessa pagina un numero o un comando compare **una volta sola**, a meno che sia una rappresentazione diversa (grafico, elenco).
- **Gotcha `/altro`**: come ogni rotta nuova dell'area privata, va aggiunta **sia** a
  `UNLOCALIZED_PREFIXES` in `proxy.ts` **sia** a `PROTECTED_PREFIXES` in
  `lib/supabase/proxy.ts` (vedi "Routing" sopra), altrimenti `next-intl` la intercetta (404) o
  la protezione a due livelli si rompe.
- **Comandi uguali ovunque** (24/12/2026, scelta di Lorenzo, `components/ui/Comandi.tsx`): indietro in alto a sinistra (`TestataFoglio`, o il chevron di `PageHeader`),
  conferma in basso a destra (`PiedeFoglio` nei fogli, `BarraConferma` nelle pagine con un modulo: prende il posto di Parla e sale sopra la tastiera); Elimina a sinistra. Mai "Salva" in alto.
  La categoria si sceglie con `CategoriaPickerSheet`: tocco, poi Conferma. **Mai un selettore fatto di pulsanti dentro una `<label>`**: gira i tocchi al primo pulsante e il foglio si riapre.
- **Primitive obbligatorie per i nuovi moduli mobile** (`components/ui/`): `PageHeader`
  (titolo grande, azione a destra, back con chevron), `SegmentedControl`
  (sottosezioni di modulo, da `SIDEBAR_SECTIONS[...].subsections`), `Sheet` (bottom sheet con
  trascinamento per chiudere, blocco scroll body, `dvh`, chiusura Esc — sostituisce i
  `modal-overlay`/`modal-panel` grezzi nei modali dell'area privata), `ListGroup`/`ListRow`
  (liste raggruppate stile Impostazioni iOS), `ActionBar` (barra fissa sopra la tab bar per
  la selezione multipla).
- **Modulo modello: Spese** (`app/(private)/spese/*`, `components/spese/*`). Gli altri moduli
  (Investimenti, Carte, Allenamenti, Agenda, Alimentazione) ereditano le fondamenta e la tab
  bar ma non sono stati ridisegnati pagina per pagina: vanno affrontati uno alla volta con lo
  stesso schema, non "per completezza" senza che sia richiesto.

### Feedback (Radar, POTENZIAMENTO 1 + ciclo chiuso)

Lorenzo lascia un feedback in meno di 5 secondi, senza ingombro visivo permanente. Più accessi,
tutti verso lo stesso sheet (`components/feedback/FeedbackSheet.tsx`, ospitato da
`FeedbackProvider` nel layout privato e aperto via `apriFeedback()` in `lib/feedback/bus.ts`):
- ~~Pressione lunga sulla tab attiva~~: tolta con la tab bar (dic 2026); restano voce, `/altro` e tasto `F`.
- **Suggerimento dopo un attrito** ("Qualcosa non va? Dimmelo", sopra la tab bar, 4 s): oggi
  scatta su `errore_api` (risposte 5xx da `/api/*`, via `fetch` osservata) ed `errore_js`; gli
  altri tipi arriveranno col tracciamento d'uso. Il tap apre l'**assistente a voce** (non lo sheet
  scritto), che chiede cosa è successo e registra il feedback con l'errore allegato. Regole anti-invadenza pure e testate in
  `lib/feedback/regole-suggerimento.ts`.
- **A voce, dall'assistente** (canale principale, scelta di Lorenzo nov 2026): il pulsante centrale
  "Parla" della tab bar apre l'assistente sopra la pagina corrente; quello che Lorenzo segnala diventa un
  feedback con quella pagina come `route` (origine `pulsante`; `suggerimento` se nasce da un errore).
  Vedi "Assistente". Il vecchio pulsante flottante in basso a sinistra (`FeedbackPulsante`) è stato tolto.
- **Riserva**: tolta il 22/12/2026 su richiesta di Lorenzo (riga in `/altro`, voci nella sidebar, tasto `F`); `/feedback`
  resta raggiungibile dal suo indirizzo.

Su mobile lo sheet scende **dall'alto** (`<Sheet posizione="alto">`): ancorato in basso veniva
coperto dalla tastiera iOS, che si apre subito.

Su iPhone i
modali coprono la tab bar (overlay `z-50` sopra la tab bar `z-30`): con un modale aperto la
pressione lunga sulla tab non è raggiungibile.

#### Dove: contesto preciso

- **Aree nominate**: `data-fb-area="modulo.pagina.sezione"` sulle sezioni principali di ogni pagina
  privata (wrapper `<div ... className="contents">`, nessun effetto sul layout), `area` obbligatoria
  su ogni `<Sheet>` e `data-fb-area` sul `.modal-panel` dei modali grezzi. Etichette leggibili
  **solo** in `lib/feedback/aree.ts`. Sui dati: `data-fb-entita="tipo:id"` (solo tipo e id).
  `npm run check:fb-aree` (in `.github/workflows/ci.yml`) fallisce se una pagina privata non ha
  aree o se un'area usata non è in `aree.ts`: **pagina/modale nuovo → aggiungi area e etichetta**.
  Pagina senza UI (solo redirect): commento `// fb-aree: <motivo>`.
- **Cattura all'apertura** (`lib/feedback/cattura.ts`): `route` template, `url` reale (path +
  query, resta solo in Supabase), `area` (lo Sheet/modale aperto più in alto, altrimenti
  l'elemento al centro dello schermo → `closest('[data-fb-area]')`), `entita`, `scroll_y`. Da
  `/altro` vale l'ultima pagina visitata.
- **"Indica il punto"**: lo sheet si smonta, barra "Tocca l'elemento · Annulla", il tap successivo
  è intercettato in capture su `window` (non attiva l'elemento). Salva `punto` (ruolo, etichetta
  max 60 caratteri con cifre → `#`, selettore stabile, posizione %). Nessuno screenshot.
- **Doppioni**: se sulla stessa `route` ci sono feedback non chiusi, lo sheet lo dice; sceglierne
  uno trasforma il testo in una nota (`nota_per`) invece di un feedback nuovo.

#### Stati e storico

```
nuovo → preso-in-carico → in-lavorazione → da-verificare → verificato
              ↓                 ↓               ↓
         serve-info ←───────────┘           riaperto → preso-in-carico
qualsiasi stato non chiuso → scartato (solo Lorenzo)
```

Matrice esplicita in `lib/feedback/stati.ts` (testata), usata da `cambiaStato()` in
`lib/feedback/queries.ts`: nessuna route scrive `stato` direttamente, ogni cambio scrive una riga
in `feedback_eventi` (timeline: `cambio-stato`/`nota`/`domanda`/`risposta`/`nota-fix`). Due
aggiunte rispetto al disegno: `in-lavorazione → preso-in-carico` (PR chiusa senza merge) e
`riaperto → in-lavorazione` (PR aperta prima del job notturno). Migration `033_feedback_ciclo.sql`
(rimappa gli stati di 031: `in-lavorazione` senza PR → `preso-in-carico`, `risolto` →
`da-verificare`). RLS come le altre tabelle: default-deny, accesso solo server-side.

- **Lorenzo** (Server Action in `app/(private)/feedback/actions.ts`, `requireWriter()`):
  `verificato`, `riaperto`, `scartato`, risposta a `serve-info`, note, testo modificabile solo da
  `nuovo`.
- **Agenti**: `POST /api/feedback/agente` (PATCH alias) con `Authorization: Bearer
  <FEEDBACK_AGENTE_SECRET>` (alias `FEEDBACK_AGENT_SECRET`, obbligatoria, fail-closed):
  `preso-in-carico`, `serve-info` (con domanda in `testo`), `in-lavorazione`, `nota-fix`,
  `{ riportati: [...] }`. `verificato`/`scartato` → **403**. `GET ?stato=...` e
  `GET ?eventi=da-riportare`.
- **Sistema**: `.github/workflows/feedback-deploy.yml` su `deployment_status` (Production,
  success): feedback `in-lavorazione` con PR mergiata **e contenuta nello SHA deployato** →
  `da-verificare` (`autore: "sistema"`). `.github/workflows/feedback-pr.yml`: PR aperta →
  `in-lavorazione`; mergiata → `nota-fix` dalla riga `Nota per Lorenzo: ...` del corpo PR;
  chiusa senza merge → `preso-in-carico`
(non se il feedback è già collegato a un'altra PR, `lib/feedback/pr-chiusa.ts`).

#### Ciclo di verifica

**Spento (dic 2026, scelta di Lorenzo, `AVVISO_VERIFICA_ATTIVO` in `FeedbackProvider`)**: si verifica da `/feedback`. Quando era attivo: un feedback `da-verificare`, aprendo la sua `route`, `FeedbackProvider` evidenzia
per 2 s il punto indicato (contorno ambra) e mostra sopra la tab bar "Avevi segnalato un problema
qui. È sistemato?" con la `nota-fix` sotto. Sì → `verificato`; No → `riaperto` + sheet "Cosa non va
ancora?" (facoltativo, diventa nota). Regole in `lib/feedback/regole-verifica.ts`: 1 avviso per
sessione, mai in `/allenamenti/sessione/*`, con un campo in focus o sopra uno Sheet; sparisce
dopo 6 s. Solo owner (il tester non lo vede). Nessuna chiusura automatica.

Pagina **`/feedback`** (non è più nei menu): schede **Per te** (domanda dell'agente, PR da approvare = `in-lavorazione` con PR, da
verificare) / In corso / Chiusi, percorso a 5 passi e frase "Adesso" per ogni feedback
(`lib/feedback/fasi.ts`, testata), testo integrale, card con area leggibile ed età, Sheet di
dettaglio con contesto, "Vai al punto", timeline, link issue/PR e azioni; card riepilogo (contatori,
tempo medio fino a `verificato`, tasso di riapertura).

#### Job notturno feedback → issue

`.github/workflows/radar-feedback-notte.yml` (01:23 UTC, più avvio manuale da Actions): legge i
feedback `nuovo`, quelli `riaperto` e le note/risposte di Lorenzo non ancora riportate; Claude Code
(`claude -p` col token dell'abbonamento, `CLAUDE_CODE_OAUTH_TOKEN`) scrive titoli e parafrasi in
`.radar-tmp/proposte.json` seguendo `.github/scripts/prompt-feedback-notte.md`, poi
`.github/scripts/feedback-notte.mjs pubblica` crea le issue `dal-lorenzo` (→ `preso-in-carico`),
riapre quelle dei riaperti con etichetta `riaperto` (`ostinato` dalla 2ª riapertura) e riporta le
note parafrasate. Il repo è **pubblico**: Claude gira senza token GitHub, secret del sito, Bash o
rete, il suo output non va nei log. Nella issue vanno solo route template, etichetta dell'area,
ruolo/etichetta dell'elemento (senza cifre né valute), **tipo** di entità e parafrasi
(`.github/scripts/feedback-issue.mjs`, testato in `feedback-issue.test.mjs`); `url`, id
dell'entità e testi originali restano in Supabase. Ogni parafrasi passa da
`.github/scripts/privacy.mjs` (importi, valute, date, email, numeri lunghi, 6+ parole copiate →
testo generico che rimanda a Supabase). Idempotente: il marcatore `<!-- feedback-id -->` evita
doppioni. Nelle notti senza testi da parafrasare Claude non parte (niente quota).

Se Claude non riesce a parafrasare (es. `CLAUDE_CODE_OAUTH_TOKEN` scaduto) le issue escono col corpo
generico e il job diventa **rosso** (email di GitHub), non più verde in silenzio.

#### Sviluppatore notturno (feedback → PR)

Le issue sono solo il registro pubblico: **chi sistema i feedback legge il testo originale da
Supabase**, mai la parafrasi. `scripts/feedback.mjs` (`elenco`, `mostra <id>` con tutta la storia,
`stato`, `domanda`) chiama `GET /api/feedback/agente` (`?stato=tutti`, `?id=<uuid>` con eventi) con
`RADAR_URL` + `FEEDBACK_AGENTE_SECRET`: in una sessione Claude Code con queste variabili "cosa ho
scritto nei feedback?" ha una risposta esatta. Stampa testi privati: mai in Actions.

Procedura in `.claude/skills/sviluppatore-feedback/SKILL.md`, eseguita da una **Routine di Claude Code**
(sessione cloud privata, ogni notte dopo il job delle issue, avviabile anche a mano da claude.ai/code →
Routines → Run now): coda riaperti → presi in carico → nuovi; per ognuno o una domanda
(`serve-info`) o una PR da `main` con `Feedback-id: <uuid>` e `Nota per Lorenzo:` nel corpo (più
`Closes #N` se c'è la issue). `feedback-pr.yml` collega la PR al feedback dalle righe `Feedback-id`
(precedenza sulle issue chiuse, così funziona anche per feedback lavorati di giorno, senza issue). Lorenzo
approva facendo merge; dopo il deploy il feedback è "Da verificare". Mai merge né stati di Lorenzo.

Testi lunghi (dettatura): 5000 caratteri per feedback e note (migration `034_feedback_testo_lungo.sql`);
senza 034 `inserisciFeedback()`/`aggiungiEvento()` spezzano il testo invece di perderlo
(`lib/feedback/testo.ts`). Con lo sheet di feedback (e i campi del dettaglio) aperti lo schermo resta
acceso (`useWakeLock`, richiesto anche al tocco del campo perché iOS lo vuole da un gesto): la dettatura
non si interrompe più per il blocco automatico.

Priorità e convenzioni per gli agenti che sistemano i feedback: `docs/agenti-da-fare.md`.

#### Team del giro notturno

**Mobile prima di tutto**: Lorenzo usa Radar soprattutto da iPhone; agenti e PR giudicano ogni
schermata prima a 390/375px, poi a desktop.

Tre Routine (principale 02:47 2h, qualità 07:47 1h30, manutenzione lun-ven 12:47 1h; Sonnet, ~30 h/settimana) seguono `.claude/skills/giro-notturno/SKILL.md`: manutenzione
delle PR aperte, feedback (`sviluppatore-feedback`), issue (`sviluppatore-issue`: `dal-collaudo` →
`dal-tester` → `bug` → `proposta` + `pronta`), revisione e rischio, poi gli agenti in
`.claude/agents/` (`revisore`, `designer-ux`, `tester-esploratore`, `ingegnere-prestazioni-sicurezza`,
`scout-prodotto`, `documentarista` la domenica). Le PR a **rischio basso** (etichetta
`rischio-basso`) le mergia il giro dopo revisione e check verdi, una alla volta, con controllo del
deploy di produzione e **rollback automatico** (PR "Revert #N") se qualcosa si rompe; quelle a
rischio alto (migration, auth, proxy, workflow, calcoli su importi...) restano a Lorenzo.
Newsletter con screenshot via `scripts/screenshot.mjs` + `scripts/newsletter.mjs` (Resend; le
immagini mostrano dati reali: solo nella scratchpad e nell'email privata, mai nel repo). Lezioni
dagli errori in `docs/lezioni-agenti.md`.

Regole per gli agenti: **costo zero** (solo abbonamento Claude Pro; mai chiavi API, crediti extra o
servizi a pagamento: se serve pagare è solo una proposta nel resoconto). Le routine non hanno
variabili d'ambiente proprie: arrivano da un blocco `VARIABILI` nel prompt della routine, caricate da
un file nella scratchpad con `NODE_USE_ENV_PROXY=1` (dettagli in `giro-notturno/SKILL.md`). Tester e
newsletter (max una al giorno) nei turni principale e qualità, se le variabili ci sono. Skill di terze parti (React/Next, Supabase,
design) in `.claude/skills/`, provenienza e licenze in `.claude/skills/ESTERNE.md`: aggiornate solo
a mano rileggendo il diff, mai scaricate in automatico.

### Assistente (Telegram + voce)

Due ingressi sullo stesso cervello (`lib/assistente/`): il bot Telegram privato e la pagina
`/assistente` per parlare a voce in tempo reale. Groq free tier per trascrizione (Whisper) e LLM.

**Cervello comune**
- **LLM con strumenti** (`strumenti.ts`, loop in `conversa.ts`, max 5 giri, stile diverso per
  `canale` telegram/voce): le letture riusano le query dei moduli (`lib/<dominio>/queries.ts`);
  uno strumento nuovo = una definizione in `DEFINIZIONI` + un `case` in `eseguiStrumento()`.
- **Nessuna scrittura senza conferma**: `proponi_movimento` crea solo una riga in
  `assistente_bozze`; spese/depositi si scrivono in `chiudiBozza()` **solo dal tocco su Conferma** (card o bottone
  Telegram, 23/12/2026: il modello non conferma mai, `gestisci_bozze_in_attesa` può solo annullare; una correzione
  con `correzione: true` sostituisce la proposta precedente invece di aggiungerne una), con UPDATE
  condizionato su `stato = 'in_attesa'` (doppio tap = una sola riga) e `fonte = 'assistente'`.
  La categoria deve esistere (`categoriaPerNome()`), altrimenti "Altro": niente categorie nuove.
- **Pasti a voce**: `proponi_pasto` crea una bozza `tipo = 'pasto'` (voci in `pasto` jsonb, importo vuoto, migration 043);
  i valori vengono dal catalogo `alimenti` se l'alimento c'è (`trovaNelCatalogo()`), altrimenti dalle stime del modello
  (segnate "stima"). Tra i due c'è `trovaAlimento()` (`lib/alimentazione/fonti-alimenti.ts`): con una marca Open Food Facts, altrimenti
  5.934 alimenti generici USDA (`alimenti-base.json`, pubblico dominio, nomi inglesi dati dal modello); un risultato con kcal lontane dalla stima si
  scarta (`plausibile()`), e alla conferma l'alimento nuovo entra nel catalogo. In "Cerca un alimento" i prodotti si cercano a richiesta. Alla conferma `chiudiBozza()` scrive le righe in `pasti` con nota "Dall'assistente".
- **Spuntino e merenda** (23/12/2026, migration `049_momento_spuntino.sql`): entrambi `tipo_pasto = 'spuntino'`, li distingue `pasti.momento`, scelto da Lorenzo (a voce, sulla
  card della proposta, nei moduli); null = pasti vecchi, vale l'ora. Elenco e conversioni **solo** in `lib/alimentazione/momenti.ts` (testato). Toccando un alimento in
  `/alimentazione` si cambiano pasto, alimento, quantità o si toglie (`ModificaPasto`).
- **Eventi a voce**: `proponi_evento` crea una bozza `tipo = 'evento'` (jsonb `evento`, migration 047; date in `lib/assistente/evento.ts`, testato). Alla
  conferma si scrive in `eventi` e si manda a Google; ogni conferma dice dove ha registrato (`messaggio` di `chiudiBozza()`).
- **Richieste di modifica all'app**: `segnala_modifica` → `inserisciFeedback()` con
  `origine = 'telegram'`, stesso ciclo notturno dei feedback.
- **Memoria breve**: ultimi `MAX_TURNI` scambi di solo testo (`storia.ts`). Telegram la salva in
  `assistente_storia` (scade dopo 30 minuti di pausa, `/nuova` la svuota); la pagina voce la tiene
  nel browser e la manda a ogni turno (validata da `validaStoria()`).

**Telegram** — webhook `app/api/telegram/webhook/route.ts`, in `API_AUTONOME`: nessuna sessione
Supabase, l'autorizzazione è nella route (header `X-Telegram-Bot-Api-Secret-Token` confrontato
con `TELEGRAM_WEBHOOK_SECRET`, fail-closed, poi `from.id` uguale a `TELEGRAM_OWNER_CHAT_ID`; gli
estranei non ricevono risposta). `telegram_update_visti` scarta i retry di Telegram; la route
risponde sempre 200. Registrazione webhook: `scripts/telegram-setup.mjs`.

**Ovunque nell'area privata**: `AssistenteHost` (layout privato) apre `ParlaConRadar` in un pannello in stile chat che nasce dal
pulsante Parla e si espande al centro (`components/assistente/assistente.module.css`: sfera di vetro che segue la voce, voci
selezionabili, barra di scrittura con microfono; Esc o tocco fuori chiudono)
quando qualcuno chiama `apriAssistente()` (`lib/assistente/bus.ts`): il pulsante centrale "Parla" della
tab bar e l'invito "Qualcosa non va? Dimmelo". **Non si mette in ascolto da solo** (scelta di Lorenzo, 23/12/2026): si
scrive, oppure si tocca il microfono. Aprire non tocca né microfono né `AudioContext`: rallentava l'animazione e iOS chiedeva il permesso. Manda a
ogni turno la pagina di partenza (e l'eventuale errore, validati da `paginaValida()`/`attritoValido()` in `lib/assistente/pagina.ts`), che
finiscono nel feedback e nel prompt. **Gotcha iOS**: `avvia()` va chiamata dentro il tocco sul microfono, perché `sbloccaAudio()`
(`lib/assistente/audio.ts`) deve creare/riprendere l'`AudioContext` e sbloccare la sintesi vocale nel gesto.

**Voce** (`/assistente`, `hooks/useConversazioneVocale.ts`, `components/assistente/`) — tutto nel
browser tranne trascrizione e LLM: microfono → VAD a energia (`vad.ts`, puro e testato: soglia
adattiva al rumore, calibrazione iniziale) → `MediaRecorder` della frase → `POST
/api/assistente/parla` → risposta letta con `speechSynthesis` (voce di sistema, una frase alla
volta, `frasiPerVoce()`) → di nuovo in ascolto. Gotcha:
- **parole a schermo mentre parla**: `POST /api/assistente/trascrivi` con l'audio fin lì (ogni 2,5 s, massimo 3 per frase e 6 al minuto per la quota
  Groq); a fine frase la trascrizione completa compare subito e a `parla` va solo il testo;
- **precisione dell'ascolto** (23/12/2026): la frase vera va a `whisper-large-v3`, le parole a schermo a `-turbo` (limiti Groq per modello, 10 al minuto e 100 al
  giorno; il turbo è anche la riserva se il primo è esaurito). `suggerimentoTrascrizione()` (`vocabolario.ts`, testato) passa a Whisper negozi, cibi e
  categorie dal database (cache un'ora) e l'ultima risposta; mai nomi veri nel codice. Fine frase dopo 1,1 s di silenzio;
- il permesso del microfono a ogni avvio dell'app installata è un limite di iOS (WebKit 280394, 327237): non si può evitare dal sito, solo chiederlo al tocco sul microfono e non ricaricare la pagina;
- **volume spento** all'apertura (scelta di Lorenzo, 23/12/2026): risponde per iscritto finché non lo accende; numeri sempre in cifre (`conversa.ts`);
- il pannello si apre dal pulsante Parla animando il **ritaglio** (`clip-path`), mai scala o raggio: deformavano testi e pulsanti in un ovale;
- si muove **solo la sfera** (grande al centro a chat vuota, nella testata dopo il primo messaggio): `Sfera.tsx`, WebGL senza librerie, gradiente CSS di riserva;
  il volume le arriva da un ref via `onLivello`, mai nello stato React; niente aloni o puntini aggiunti (scelta di Lorenzo, 22/12/2026);
- con la tastiera aperta il pannello segue `visualViewport` (`hooks/useSopraLaTastiera.ts`), altrimenti iOS lo manda fuori schermo;
- velocità: le funzioni Vercel girano a Dublino (`regions` in
  `vercel.json`) perché il database è in Irlanda: non spostarle lontano da Supabase;
- serve `microphone=(self)` nel `Permissions-Policy` di `next.config.ts`;
- l'avvio va fatto dentro un tap (iOS sblocca microfono e sintesi vocale solo da un gesto);
- su iPhone il microfono si chiude mentre Radar parla (con il microfono aperto iOS manda l'audio
  nella capsula auricolare): lì si interrompe toccando il cerchio; altrove anche parlando, con
  soglia ×3 contro l'eco;
- Whisper "sente" frasi nel silenzio ("Sottotitoli creati dalla comunità Amara.org"):
  `trascrizioneValida()` le scarta lato server;
- le API (`/api/assistente/*`) accettano solo l'owner (`rifiutaSeNonOwner()`), mai il tester;
- gli errori mostrano il motivo vero (`ErroreGroq`, chiave mancante, migration mancante): pagina e bot
  sono solo di Lorenzo. Modello di default `openai/gpt-oss-120b` con `reasoning_effort: "low"`: il primo
  default (`llama-3.3-70b-versatile`) era nelle deprecazioni di Groq e in produzione dava sempre errore.
  Prima di cambiare modello controllare console.groq.com/docs/deprecations.

### Prompt Builder (`/prompt`)

Strumento di lavoro (da `/altro` e dalla sidebar): compone prompt per **Gemini** o **Claude** dal contesto salvato
dei progetti (`pb_progetti`, `pb_persone`, `pb_documenti`, `pb_cronologia` max 60, `pb_profilo`; migration
`038_prompt_builder.sql`). Logica pura e testata in `lib/prompt-builder/modello.ts` (10 preset di deliverable,
modello Gemini a sezioni in grassetto, Claude a tag XML), ripresa dall'artefatto "Prompt Builder PMO".
- **Rifinitura con Groq gratuito** in streaming (`app/api/prompt-builder/rifinisci/route.ts`, `completaInStreaming()`
  in `lib/assistente/groq.ts`): all'AI va solo la bozza con i segnaposto `{{MATERIALE}}` e `{{DOCUMENTI}}`;
  materiale e documenti restano nel browser e li rimette `riempi()`. Errore o quota Groq → prompt del modello.
- **Progetti riservati** (cliente che consente solo Gemini): nessun dato a un'AI. Il blocco è **sul server**: la route
  legge il progetto dal database (`inviabileAdAi()`) e rifiuta anche testi che citano nome o cliente di un progetto
  riservato (`citaRiservati()`). In UI badge e pulsante "Genera" disattivato, resta "Solo modello".
- Testo dei documenti estratto **nel browser** (`lib/prompt-builder/estrai-testo.ts`: `pdfjs-dist`, `mammoth`,
  caricati solo quando servono); il server riceve solo testo (max 60.000 caratteri).
- Import del backup JSON dell'artefatto: `mappaBackup()` + upsert su `id_esterno`, ripetibile senza doppioni.

### Decision log (dal README)

- **Prompt Builder su Groq, progetti riservati bloccati sul server** (dic 2026): costo zero (stessa chiave
  dell'assistente) e alla rifinitura va solo la bozza con i segnaposto, non documenti né appunti. Il cliente CA
  Auto Bank consente solo Gemini: per i progetti riservati nessun invio a un'AI, e il controllo sta nella route
  perché un errore del browser non deve bastare a mandare dati fuori.

- **Assistente su Groq, non Gemini né Claude API** (nov 2026): Telegram Bot API e Groq free tier
  costano zero; Groq non addestra sui dati inviati, mentre il free tier Gemini sì (qui passano
  spese e portafoglio). Claude Pro non include l'API. È l'unica chiamata a un LLM esterno dentro
  il sito: eccezione voluta alla regola "categorizzazione a regole, niente AI", limitata
  all'interpretazione delle richieste; il dato entra solo dopo conferma manuale.
- **Voce a turni con sintesi di sistema, non speech-to-speech** (nov 2026): i modelli audio
  nativi (Gemini Live) suonano più naturali ma oggi sono a pagamento (~0,02 $/min); la versione
  a turni costa zero. Se in futuro serve, si sostituisce solo il motore in
  `useConversazioneVocale`, strumenti e bozze restano gli stessi.

- **Regole di categorizzazione dall'app** (dic 2026, idea da Firefly III/Actual): `/spese/regole`, tabella
  `regole_categorie` (`039_regole_categorie.sql`). "Se il testo contiene X (tipo, fonte) → categoria Y o non
  importare", nell'ordine scelto, **prima** delle regole del codice (`lib/categorization/rules.ts`) nell'import
  grezzo (`applicaCategorizzazione(righe, regoleUtente)`). "Applica ai movimenti passati" cerca X in titolo,
  descrizione e dettaglio, mostra quanti movimenti cambiano e aggiorna la categoria solo dopo la conferma.
- **Bollette e abbonamenti attesi** (dic 2026, idea da Firefly III/Wallos): `/spese/attesi`, tabella `pagamenti_attesi`
  (`040_pagamenti_attesi.sql`). Lorenzo dice cosa aspetta (testo da cercare, importo, cadenza, una scadenza); lo stato del
  periodo (pagato, importo cambiato oltre la tolleranza, in arrivo, non trovato) si calcola all'apertura confrontando i
  movimenti caricati (`lib/spese/attesi.ts`, testata): nessun cron. Suggerimenti dalle uscite ricorrenti già trovate.
- **Ricorrenti scelte da Lorenzo** (23/12/2026): `/spese/ricorrenti` elenca quelle trovate da `trovaRicorrenti()` (anche bollette con importo
  variabile), propone gli esercenti che si ripetono (mensa, caselli) e fa cercare tutti gli altri; si aggiungono, modificano, uniscono o tolgono.
  Le scelte stanno in `ricorrenti_correzioni` (047, 048), i movimenti non si toccano; `elencoRicorrenti()` è pura e testata. In `/spese` c'è il riassunto.
- **Budget mensile tolto** (23/12/2026, scelta di Lorenzo, forse torna): via da Spese, home, Impostazioni, "Buongiorno" e recap della
  settimana. Restano la tabella `budget_spese` (041) e la sua voce nel backup; il codice è nella storia di git (PR 570 e prima).
- **Spese in stile life planner** (dic 2026): `/spese` mostra un mese alla volta (frecce, `?mese=AAAA-MM`): speso, entrate,
  risparmiato, bolle per categoria, calendario giorno per giorno e sotto (25/12/2026) i movimenti, filtrabili toccando bolla o
  giorno, ricorrenti dentro la loro card e `MovimentiPerCategoria` (ciambella SVG da toccare o scorrere, elenco delle categorie che si apre sulle spese,
  `lib/spese/torta.ts` testata). I grafici a linea sono stati tolti il 23/12/2026: niente recharts in Spese. Logica in `lib/spese/mese.ts`.
- **Overview/Gestione separate in Spese**: Overview è sola lettura (aggregati, grafici);
  Gestione è l'unico posto con CRUD. Evita di mischiare le due responsabilità nello stesso
  componente.
- **Import Excel pre-categorizzato**: la categorizzazione (ex-CSV grezzo + euristica
  automatica, che finiva quasi sempre in "Altro") è stata spostata in una chat Claude dedicata
  fuori da questa repo; il sito valida e importa un file Excel già pronto in formato fisso,
  senza più logica di categorizzazione lato server.
- **Dedup import su data+importo+titolo+fonte**: deselezionato di default ma forzabile a mano,
  non bloccante — evita sia doppioni silenziosi sia falsi positivi.
- **`categorie.colore` come riferimento a variabile CSS** (`var(--cat-...)`), non hex fisso: colori
  coerenti tra tema chiaro/scuro senza duplicare la palette nel database.

Collezione carte, agenda, allenamenti e portfolio pubblico sono in sviluppo attivo/parziale per
scelta, non per dimenticanza — non aggiungerli "per completezza" senza che sia richiesto.
