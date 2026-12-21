# Lezioni degli agenti

Cosa non ha funzionato e cosa fare diversamente: PR chiuse senza merge, feedback riaperti più
volte, scelte che Lorenzo ha corretto. Lo legge il giro notturno all'inizio di ogni notte e lo
aggiorna il documentarista la domenica. Mai testi di Lorenzo né dati personali (repo pubblico).

## Lezioni

- Moduli da telefono: con `<form action>` React 19 svuota i campi anche quando l'azione torna un errore, e senza
  rete l'azione lancia. Per un modulo nuovo usa `hooks/useModulo.ts`; nelle mutazioni degli hook,
  `hooks/eseguiMutazione.ts`. Le Server Action accettano al massimo 1 MB: le foto vanno ridotte prima.
  Questi problemi si vedono solo provando con le scritture che falliscono e con l'invio interrotto.
- Quando le PR aperte si accumulano e ogni merge costa un deploy, conviene un pacchetto: un ramo da `main` con un
  commit (squash) per ogni PR a rischio basso, provato insieme e rivisto per le interazioni (29/11). La prova d'insieme
  ha trovato difetti che le revisioni singole non avevano visto (nome del blocco troncato, avviso sopra la barra di
  selezione).
- Un `<Link>` di Next verso una route `/api/*` parte da solo in anticipo: usa `prefetch={false}` (un `<a>` è
  rifiutato dal lint).
- Per un nuovo elemento fisso sopra la tab bar, registralo in `lib/feedback/avviso-in-basso.ts` così gli avvisi si
  spostano invece di coprirlo.
- Build locale senza Google Fonts: sostituisci solo in locale l'import `next/font/google` in `app/layout.tsx` con una
  funzione finta e ripristina il file prima di ogni commit.
- Le variabili mancanti nell'ambiente cloud non devono fermare tutta la notte: si salta solo
  la fase che le richiede e lo si dice in cima al resoconto (dal 30/09 al 24/10 lo sviluppatore
  si è fermato ogni notte dopo pochi secondi senza che nessuno se ne accorgesse).
- Le variabili segrete non si configurano nell'ambiente cloud: le routine girano nel progetto e le
  ricevono dal blocco `VARIABILI` del loro prompt. Il `fetch` di Node ignora il proxy di rete della
  sessione se manca `NODE_USE_ENV_PROXY=1`: gli script (`scripts/feedback.mjs`, newsletter,
  screenshot) fallivano per questo, non per i dati.
- Una pagina fuori da `app/[locale]/` che non è in `UNLOCALIZED_*` di `proxy.ts` dà 404 (il recupero
  password è rimasto rotto così). Quando aggiungi una rotta, controlla subito `proxy.ts` e scrivi un
  test e2e da visitatore che la apre davvero.
- Un secret rigenerato o ricreato non vale finché non c'è un nuovo deploy Vercel: tre PR `docs:`
  consecutive (promemoria, rigenerazione, ricreazione) sono nate dal non verificarlo. Prima di
  toccare un secret, controlla in quali posti vive (Vercel, GitHub, prompt delle routine) e aggiorna
  tutti insieme.
- Tester e newsletter richiedono le variabili: prima limitati al turno principale, poi estesi a
  tutti i turni dove le variabili ci sono. Non assumere dove girano: leggi lo stato delle variabili
  a inizio turno e salta solo la fase che manca.
- Skill di terze parti: leggerle per intero e adattarle prima di copiarle (le due scartate usavano
  token Vercel o Python senza bisogno). Mai installarle in automatico dal web.
- Costo zero: nessuna soluzione può richiedere chiavi API o piani a pagamento; se serve, è una
  proposta nel resoconto, non un'azione.
- Metadata Next.js: l'immagine `opengraph-image` della convenzione non è ereditata dalle pagine annidate che
  definiscono il proprio `openGraph` (la home sì). Dopo un cambio ai metadata controlla `og:image` anche su
  `/progetti/<slug>` in produzione (25/10: #115 aveva tolto l'immagine ai progetti, corretto da #116).
- Un file di convenzione in root (`sitemap.xml`, `robots.txt`) passa dal matcher di `proxy.ts`: senza
  esclusione next-intl lo rende 404 (vedi #113).
- La newsletter non partiva per due motivi, non per mancanza di novità: il tag `newsletter/ultima` non
  è mai stato creato e Resend risponde 403 perché il dominio `lorenzo-de-luca.com` non è verificato
  su resend.com/domains. Con il 403 l'invio fallisce comunque: il resoconto passa da Gmail.
- Nelle worktree degli agenti: mai `git add -A` dal checkout principale con `.claude/worktrees` presente
  (finiscono come repository incorporati nel commit); rimuovi le worktree prima del commit.
- Nessuna PR chiusa senza merge né feedback `ostinato` negli ultimi 7 giorni: nulla da imparare da lì.
- Password con caratteri speciali (`!`): nel file delle variabili vanno tra virgolette singole e il JSON
  del login si costruisce con `JSON.stringify` in node, mai a mano nella shell. Il rifiuto "Invalid login
  credentials" del 26/10 (#133) non era una password sbagliata: con le variabili del prompt il login dà 200.
- Collaudo rosso solo sulle anteprime Vercel (26/10, dalle 09:54): il login del tester riusciva (i test
  partivano, la produzione passava a mano con `workflow_dispatch`) ma le pagine private finivano su un
  percorso `/login`. Causa vera: il secret GitHub era stato salvato con il nome sbagliato
  (`VERCEL_BYPASSS_SECRET`, tre S), quindi il workflow leggeva `VERCEL_BYPASS_SECRET` vuoto e Vercel
  mandava il test al suo login (le anteprime sono protette). Non erano i secret del tester né il codice.
  Un secret GitHub non si rinomina: si crea quello giusto e si cancella l'altro. Da allora il collaudo
  si ferma subito con un messaggio che dice il motivo (`tests/e2e/diagnosi-accesso.ts`), e nel log
  Actions la riga `VERCEL_BYPASS_SECRET:` vuota è il segnale. Le variabili di Vercel valgono solo per i
  deploy nuovi: per verificare serve un'anteprima fresca, non il rilancio di una vecchia.
- Nella sandbox `gh pr create` fallisce (GraphQL): usare gli strumenti GitHub MCP o `gh api repos/.../pulls`.
  `npm run dev` richiede `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` fittizie, e il build
  locale non raggiunge Google Fonts: la verifica del build è la CI.
- Un agente che pusha da una worktree con un branch già esistente può includere commit altrui (successo
  con `audit/home-ux`): partire sempre da `origin/main` con `git checkout -B <nuovo> origin/main`.
- `git fetch origin` prima di ogni `git checkout -B <branch> origin/main`: il 26/10 (sera) un branch creato da un
  `origin/main` locale vecchio non aveva le PR appena mergiate, e il collaudo (che esegue i test dell'unione con
  `main` contro l'anteprima del solo branch) è andato rosso con 18 test falliti (#159). Si sistema con un merge di
  `origin/main` nel branch, non con un workaround nei test.
- Prima del merge di una PR guarda che anche `collaudo` (non solo `controlli`) sia concluso: il 26/10 #154 è stata
  mergiata con `collaudo` ancora in corso (è poi risultato verde, ma la regola resta).
- Worktree degli agenti: `node_modules` come symlink fa fallire Turbopack (`next build`); per un build in worktree
  serve `npm ci` dentro la worktree. Il build locale non raggiunge Google Fonts: la verifica è la CI.
- Log del collaudo: `gh api .../actions/jobs/<id>/logs` è bloccato dal proxy; usa lo strumento GitHub MCP
  `get_job_logs` con `run_id`, `failed_only` e `return_content`.
- `ModalDialog` → `Sheet` non è solo estetica: lo Sheet non trattiene il focus, non lo restituisce e chiude su tocco dello sfondo / Esc su `window` (il vecchio modale no, vedi #150). Per i form usa `chiudiSuSfondo={false}` e segnala il compromesso nella PR; prima di convertire molti modali conviene portare il focus trap dentro `Sheet` (PR #185, #195 aperte per questo).
- Il collaudo di una PR può metterci da 2 a 11 minuti (27/10, #194): non è bloccato finché lo stato è `in_progress`; controlla con `gh api repos/.../actions/runs/<id> --jq .status` invece di rileggere tutto.
- `list_workflow_runs` (MCP GitHub) restituisce decine di KB: usa `gh api ... --jq` con i soli campi che servono.
- Cambio lingua: con `localePrefix: as-needed` il `Link` di next-intl verso l'italiano produce `href="/it"`, che il proxy reindirizza (307) a `/`: funziona, ma c'è un redirect in più. Se lo si vuole evitare, passare `href` già senza prefisso.
- `<html lang>` fisso nel layout radice: `HtmlLangSync` lo allinea solo dopo l'idratazione; per il fix pieno servirebbe spostare `<html>` in `app/[locale]/layout.tsx` (#192 resta aperta).
- `npm run dev` riscrive `AGENTS.md` nella working tree (blocco "nextjs-agent-rules"): prima di `git add`/commit
  ripristinalo con `git checkout AGENTS.md`, non va incluso nelle PR (28/10).
- `Sheet` con `className="p-5"` (o altre utility di padding) annulla il `pb` con `env(safe-area-inset-bottom)` di
  `.modal-panel`: sull'iPhone il pulsante in fondo finisce sotto la home indicator. Usare
  `pb-[max(1.25rem,env(safe-area-inset-bottom))]` come in `BarcodeScanner`/`PastoEditModal`. Stesso difetto ancora in
  Corretto (verificato il 28/10): `DeleteConfirmDialog`, `BulkEditModal`, `FilterBar`, `CategoriaPickerSheet`, `TransactionDetailModal` usano già il `pb` con safe-area; per i nuovi Sheet con padding proprio ricordalo (28/10).
- Più `Sheet` impilati (scanner sopra la modifica template): ora Esc chiude solo quello in cima (`Sheet.tsx`, come
  `ModalDialog`); prima chiudeva entrambi e si perdevano i dati del form sotto (28/10, #202).
- `eventDisplay` dentro `views` di FullCalendar non cambia lo stile degli eventi mese: per i pallini mobile
  dell'agenda si è usato solo CSS sugli eventi `block` (`.agenda-calendar`, #216). Per provare CSS di FullCalendar
  senza dati reali: pagina HTML con i bundle `index.global.min.js` di `node_modules/@fullcalendar/*` e Playwright
  (il CDN non è raggiungibile dalla sandbox).
- Test e2e in sandbox: serve `PW_CHROMIUM_PATH` (il Chromium preinstallato ha una versione diversa da quella attesa da
  Playwright) e `E2E_BASE_URL=<RADAR_URL>`; la routine ha un limite di ~2 min per comando, usa `-g` per sottoinsiemi.
- Resend risponde ancora 403 (dominio `lorenzo-de-luca.com` non verificato): confermato il 28/10, la newsletter non
  può partire finché non lo verifichi su resend.com/domains.
- Issue stale (1/11): #193 (tap target piccoli) e #181 (lista "Altre carte") risultano già in gran parte
  risolte da PR successive (#199, #200, #212, #223, #239, #241, #260, #265 per la prima; #230, #235 per la
  seconda) ma sono ancora aperte. Prima di lavorare su una issue vecchia, confrontala con `git log` e
  chiudi o riduci quella che resta; le PR con "parte di #N" non la chiudono da sole.
- Nessuna PR chiusa senza merge né feedback `ostinato` nell'ultima settimana (PR #240-#269 tutte mergiate).
- Una lettura fatta con POST rompe il tester in sola lettura (storico prezzi carte, #263): le letture sono GET.
- `sr-only` (position absolute) dentro un `th`/`td` di una tabella in un contenitore `overflow-x-auto` non posizionato
  allarga la pagina: a 375px `/allenamenti/storico` scorreva in orizzontale (418px, collaudo rosso su #283, 01/11).
  Per un'intestazione vuota usa `aria-label` sul `th`, non un `span.sr-only`.
- Sandbox degli agenti (13/11): `npx playwright install` è bloccato dal proxy (cdn.playwright.dev); usa il Chromium
  preinstallato con `executablePath` (`/opt/pw-browsers/chromium-*/chrome-linux64/chrome`). `gh issue list` fallisce
  (GraphQL non disponibile): usa `gh api repos/DevDelu/sito-personale/...` o gli strumenti GitHub MCP.
- Turno del 8-14/11: nessuna PR chiusa senza merge né feedback `ostinato`. Le PR "parte di #N" (es. #331 in tre
  passi, #312) sono andate bene a pezzi piccoli; chiudi la issue solo nell'ultima con "chiude #N".
- Dopo un aggiornamento di dipendenze (#326) controlla che `npm audit` e i test passino prima di unire altre
  PR: l'override di `uuid` per `exceljs` serve a tenerlo pulito.
- Prima di lavorare su una proposta guarda il codice: #181 (lista "Altre carte") e #273 (riepilogo dopo l'import spese)
  risultano già fatte in gran parte (riga-bottone con ruolo, "Importate N spese… righe lasciate fuori"); #192 (html lang)
  era risolta ed è stata chiusa il 13/11.
- **Il traffico degli agenti conta nei limiti del piano gratuito Vercel** (26/11): il 21/11 Vercel ha sospeso il
  sito (CPU delle funzioni oltre le 4 ore, dopo gli avvisi su richieste CDN e spazio funzioni). Tra il 26/10 e il
  21/11 il collaudo era partito 496 volte, 266 sulle anteprime, con circa 28 pagine caricate due volte a giro.
  È la causa più probabile (la pagina Usage non è stata vista). Controlli sul sito vero solo dove servono; vedi
  "Budget Vercel" in `giro-notturno/SKILL.md`. Un collaudo con quasi tutto rosso va controllato prima con `curl`
  sulla home e l'header `x-vercel-error`.
- Prima di aprire una PR nuova, controlla che le PR **aperte** non tocchino già quei file
  (`pull_request_read` → `get_files`, oppure `git fetch origin refs/pull/N/head`): il 30/11 due PR sulle date si
  sono rivelate doppioni di una già aperta e sono state chiuse. I nomi dei rami remoti non bastano. Leggi anche
  i commenti di quella PR: dicono cosa manca e perché.
- Prove in sandbox con il sito spento: build di produzione + un finto Supabase locale bastano per provare nel
  browser i percorsi che scrivono (si controllano le richieste arrivate al finto database). Controlla che il
  finto server di prima sia davvero chiuso, altrimenti si provano le risposte vecchie.
- Il finto Supabase non controlla le colonne: una query su una colonna che non esiste lì passa. Prima di usare una
  colonna cercala nelle migration, tabella per tabella (il 30/11 una correzione leggeva una colonna di un'altra
  tabella e, con il ripiego silenzioso, non avrebbe fatto nulla).
