# Archivio personale

Sito personale con area pubblica (portfolio bilingue IT/EN) e area privata a singolo utente
(spese, investimenti, carte, allenamenti, agenda, alimentazione, feedback). Next.js (App Router)
+ Supabase + Vercel. Stato e prossimi passi per modulo: `docs/roadmap.md`.

> Nota per chi tocca il codice con un assistente AI: questo progetto usa Next.js 16, con
> `middleware.ts` rinominato in `proxy.ts` (funzione `proxy()`). Vedi `AGENTS.md`/`CLAUDE.md`
> prima di modificare routing o auth.

## Setup locale

1. Installa le dipendenze:

   ```bash
   npm install
   ```

2. Crea un progetto su [supabase.com](https://supabase.com) (piano free).

3. Nell'SQL Editor di Supabase, esegui **in ordine** tutti i file in `supabase/`:
   `schema.sql` e poi le migration numerate (`002_...` fino alla `034_feedback_testo_lungo.sql`,
   in ordine). Ogni file ha un commento in testa che spiega cosa cambia; sono pensati per essere eseguiti una volta sola, in sequenza.

4. In Supabase, vai su **Authentication > Users** e crea manualmente il tuo utente
   (email + password). Non esiste un flusso di registrazione pubblico: l'unico account
   previsto è quello che crei qui.

5. Copia `.env.example` in `.env.local` e compila le variabili (Project Settings > API):

   ```bash
   cp .env.example .env.local
   ```

   - `NEXT_PUBLIC_SUPABASE_URL` — URL del progetto
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — service role key (**segreta**, mai esposta al client;
     usata solo server-side per leggere/scrivere spese bypassando la Row Level Security)

6. Avvia il server di sviluppo:

   ```bash
   npm run dev
   ```

   Apri [http://localhost:3000](http://localhost:3000). `/` è la homepage pubblica,
   `/login` porta all'area privata, `/spese` è protetta e richiede login.

## Altri moduli e automazioni

- **Feedback (Radar)**: Lorenzo lascia un feedback in pochi secondi da ogni pagina; un job notturno
  lo trasforma in issue (parafrasi senza dati), un agente sviluppatore apre la PR, Lorenzo approva
  col merge e poi verifica in produzione. Pagina `/feedback` con lo stato di ognuno.
- **Team di agenti notturni**: tre routine di Claude Code (principale, qualità, manutenzione) con
  agenti per revisione, design, test, prestazioni/sicurezza, ricerca e documentazione. Le PR a
  rischio basso sono mergiate con rollback automatico. Dettagli per gli agenti in `CLAUDE.md` e
  `.claude/skills/giro-notturno/SKILL.md`; lezioni in `docs/lezioni-agenti.md`.
- **Collaudatore e2e**: `npm run test:e2e` (Playwright, utente tester in sola lettura), a ogni
  deploy di produzione e ogni notte (non sulle anteprime, limiti Vercel). Vedi `tests/e2e/README.md`.
- **Portfolio pubblico**: homepage e `/progetti` in IT/EN, con metadata tradotti, hreflang e JSON-LD.
  Barra di avanzamento e sezioni animate allo scroll solo con CSS; sette sfere del drago nascoste in home.
- **Privacy e accessibilità**: modalità discreta che sfoca importi e liste; "riduci movimento"
  disattiva animazioni e grafici animati; tap target da 44px su telefono in quasi tutti i moduli;
  errore dell'area privata con "Riprova" (`app/(private)/error.tsx`) e 404 col tema del sito.
- **Alimentazione, Allenamenti, Carte**: scanner barcode in uno Sheet, lista Gestione a righe su
  telefono; countdown di preparazione configurabile con indicatore wake lock; dettaglio e modifica
  carta in Sheet, errori di salvataggio mostrati.

## Modulo Spese

Quattro pagine sotto `/spese`, tutte dietro login:

- **`/spese` — Overview**: solo aggregati. Card entrate/uscite del periodo + saldo cumulativo
  da inizio tracciamento (non filtrato dal periodo), grafico ad area con l'andamento
  giornaliero delle spese, grafico a torta per categoria. Un'unica `FilterBar` (preset
  7/30 giorni/mese corrente + range personalizzato, più filtro categoria) è condivisa da
  entrambi i grafici.
- **`/spese/gestione` — Gestione**: tabella con ricerca testuale (titolo/descrizione), filtro
  categoria/tipo/data, paginazione (50 righe/pagina), modifica (modale) ed eliminazione
  (con conferma) per ogni movimento. Legge dalla view `movimenti_con_categoria` (spese +
  depositi unificati in sola lettura); le modifiche scrivono sempre sulla tabella originale
  tramite `/api/movimenti/[tipo]/[id]`.
- **`/spese/importa` — Import Excel**: carica un file `.xlsx` con struttura fissa
  (`tipo, data, importo, categoria, titolo, descrizione, nominativo, dettaglio, fonte`,
  generato da una chat Claude dedicata fuori da questa repo, non dal sito). Le righe che non
  rispettano le liste ammesse vengono segnalate riga per riga senza bloccare le altre. Le righe
  già presenti in `spese`/`depositi` (stessa combinazione data+importo+titolo+fonte) sono
  marcate "già presente" e deselezionate di default in anteprima, ma restano forzabili a mano.
  Solo le righe selezionate vengono scritte, e solo al click su "Conferma e importa".
- **`/spese/nuovo` — Aggiungi movimento**: form diretto (spesa o entrata) per inserimenti
  manuali, `fonte = 'manuale'`.

`fonte` non è mai enfatizzata in Overview (compare solo, in piccolo, nella tabella Gestione):
serve solo internamente a distinguere l'origine del dato (`crypto`, `intesa`, `manuale`).

## Deploy su Vercel

1. Collega il repository GitHub a un nuovo progetto Vercel.
2. In **Project Settings > Environment Variables**, aggiungi le stesse tre variabili di
   `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`) per l'ambiente Production (e Preview, se lo usi).
3. Deploy. Il piano Hobby di Vercel + il piano free di Supabase coprono questa fase a costo
   pressoché zero.

## Decision log

- **Regole di categorizzazione modificabili dall'app** (dic 2026): le regole del codice restano (estraggono
  nominativi e gestiscono i casi complessi), ma quelle scritte da Lorenzo in `/spese/regole` vengono prima, così
  un esercente nuovo si sistema senza una PR. Riapplicarle allo storico chiede sempre una conferma con il numero
  di movimenti che cambiano.
- **Prompt Builder dentro Radar, con Groq e blocco lato server dei progetti riservati** (dic 2026): sostituisce
  l'artefatto "Prompt Builder PMO". La rifinitura usa Groq gratuito (zero costi, stessa chiave dell'assistente);
  all'AI va solo la bozza con i segnaposto, mentre documenti e appunti restano nel browser. Per i progetti
  riservati (cliente che consente solo Gemini) la route rifiuta qualunque invio, anche se il browser sbagliasse.
- **Budget Vercel: niente collaudi né agenti automatici sul sito vero** (dic 2026): a novembre il piano
  Hobby è andato in pausa per un mese (CPU, richieste CDN e spazio funzioni oltre il gratuito), soprattutto
  per collaudi a ogni deploy e ogni notte e per le anteprime create dai push degli agenti. I workflow
  automatici ora partono solo a mano e le anteprime dei branch degli agenti si saltano
  (`scripts/vercel-ignore.sh`). Regole in CLAUDE.md, sezione "Budget Vercel"; costo resta zero.
- **Split Overview/Gestione (invece di un'unica dashboard)**: la vista combinata rendeva la
  pagina principale pesante e mischiava due compiti diversi ("quanto ho speso" vs "correggi
  questa riga"). Overview resta sola lettura e leggera (nessuna tabella, solo aggregati);
  Gestione è l'unico posto con CRUD completo, così le due responsabilità non si mischiano più
  nello stesso componente.
- **Import Excel pre-categorizzato (non più CSV grezzo + categorizzazione automatica)**: le
  versioni precedenti importavano CSV grezzi di Crypto.com/Intesa Sanpaolo e provavano a
  categorizzare automaticamente lato server (euristica a parole chiave). In pratica la
  maggior parte delle righe finiva comunque in "Altro" (per Crypto.com sempre, non avendo
  categoria bancaria). La categorizzazione è stata spostata in una chat Claude dedicata fuori
  dal sito, che restituisce un file Excel già pronto in un formato fisso: il sito si limita a
  validare e importare, senza più logica di categorizzazione lato server.
- **La torta "spese per categoria" può mostrare quasi solo "Altro" anche a codice corretto**:
  non è un bug di join né di mapping (verificato: `categoria_id` non è mai null, le 12
  categorie esistono con nomi esatti, l'import rifiuta esplicitamente le righe con categoria
  non riconosciuta invece di forzarle su "Altro"). La causa è che i dati attualmente in tabella
  precedono il flusso di import Excel attuale — sono il risultato del remap della migrazione
  003 da un set di 12 categorie generiche a quello attuale più corto, dove gran parte delle
  vecchie categorie bancarie non ha equivalente diretto. Finché non si importa un file Excel
  vero tramite `/spese/importa` (o si ricategorizzano le righe storiche da Gestione), la torta
  riflette correttamente questo stato, non lo nasconde.
- **Dedup sull'import (chiave data+importo+titolo+fonte)**: introdotto perché la chat di
  categorizzazione esterna può ricevere in input export che si sovrappongono a import
  precedenti (es. un nuovo estratto conto che riparte da una data già coperta). Deselezionare i
  duplicati di default invece di bloccarli evita sia i doppioni silenziosi sia falsi positivi
  bloccanti — l'utente vede cosa viene marcato come duplicato e decide riga per riga.
- **`categorie.colore` come riferimento a variabile CSS** (`var(--cat-alimentari)` ecc.) e non
  come hex fisso: mantiene i colori coerenti tra tema chiaro/scuro senza duplicare la palette
  nel database.
- **Audit visivo dell'area privata (Radar) sui token del design system**: l'area privata già
  usava di default gli stessi token/utility del resto del sito (`--accent`, `.card`,
  `.btn-*`, `.field-input`, font Fraunces/Space Grotesk/JetBrains Mono, sidebar responsive a
  drawer su mobile); l'audit ha trovato solo poche macchie di colore hardcoded fuori palette
  (badge "da verificare" in `/spese/importa` e avvisi "Prepara", poi tolti con `SessioneGuidata`, entrambi in
  giallo/ambra Tailwind di default) e le ha allineate al token `--accent` esistente, senza
  introdurre nuovi colori. Il testo bianco con contorno scuro nell'etichetta della ciambella
  investimenti (`AllocationChart`) resta invariato di proposito: deve restare leggibile sopra
  fette di colore arbitrario, non sopra `--surface`, quindi non è un token di tema.
- **Accento unico bordeaux su tutto il sito (non più ambra su `:root`/bordeaux solo su
  `.site-public`)**: `--accent` su `:root` (area privata) è stato allineato al bordeaux già
  usato dal sito pubblico (`#7e2537` chiaro / `#d4546d` scuro, foreground validati per
  contrasto — vedi commento su `.site-public` in `globals.css` per la provenienza del colore).
  Prima le due aree avevano hue diversi (ambra in privata, bordeaux in pubblica); ora l'accento
  è coerente ovunque, riducendo la palette invece di introdurne una terza. `.site-public`
  mantiene la propria dichiarazione di `--accent` (ora ridondante ma innocua) perché resta
  l'unico posto a isolare anche `--background`/`--surface`/`--border`/`--stamp`, propri solo
  del sito pubblico. I colori dedicati che riprendevano di proposito lo stesso hue dell'ambra
  (`--invest-etf`, `--agenda-personale`) sono lasciati invariati: sono token di categorizzazione
  indipendenti (hex propri, non `var(--accent)`), non l'accento del tema.

- **Snapshot storico in `pasti` (Fase A modulo Alimentazione)**: kcal/proteine/carboidrati/grassi
  su ogni riga di `pasti` sono calcolati una sola volta all'inserimento (quantità × valori/100g
  dell'alimento in quel momento) e non più ricalcolati da un join a `alimenti`, stesso principio
  già in uso in `sessioni_log` (modulo Allenamento) verso `scheda_esercizi`: se l'utente corregge
  un valore nel catalogo alimenti dopo aver loggato un pasto, i pasti già registrati non devono
  cambiare. `pasti.alimento_id` è `on delete set null` e `alimento_nome` è anch'esso uno snapshot,
  per restare leggibile anche se l'alimento originale viene rimosso dal catalogo. TDEE (Mifflin-St
  Jeor) e riepilogo giornaliero sono calcolati in TypeScript in `lib/alimentazione/queries.ts`,
  non con una vista SQL: nel repo non esiste un equivalente di "vista calcolata" per logica con
  più di un semplice join (il costo-base FIFO di Investimenti segue lo stesso principio). Fuori
  scope per questa fase, per scelta: integrazione con i giorni di allenamento del modulo workout,
  catalogo esterno/barcode/foto/AI, ricette/meal planning/lista della spesa, notifiche/promemoria.

- **PWA + Web Push (invece di Capacitor/React Native) per le notifiche su iPhone**: serve solo
  "svegliare" Lorenzo su alcuni eventi (es. token Google scaduto in Agenda) dal proprio telefono,
  non un'app nativa completa. Capacitor/React Native avrebbero richiesto un account sviluppatore
  Apple a pagamento, pubblicazione su App Store e una seconda codebase/pipeline di build da
  mantenere in parallelo al sito Next.js. Con una PWA installabile (già presente, vedi PR #30) +
  Web Push standard (VAPID, libreria `web-push`, nessun servizio esterno a pagamento tipo
  Firebase/OneSignal) restano un solo repo, un solo deploy (Vercel) e zero costi ricorrenti; il
  limite noto è che su iOS/iPadOS le notifiche funzionano solo dall'app aggiunta alla Home (Safari
  → Condividi → Aggiungi a Home, richiede 16.4+), non dal sito visitato nel browser. Vedi
  CLAUDE.md, sezione "PWA e notifiche push", per i dettagli implementativi.

- **Promemoria spese CSV condizionale (21/11/26)**: il cron della domenica non invia il push se l'ultimo
  import è di 3 giorni o meno, misurato su `created_at` delle spese con fonte diversa da `manuale` e
  `assistente`. Un solo dato (`getUltimoInserimentoImport()`) alimenta anche la riga "Ultimo caricamento"
  in Spese. Se la lettura fallisce, il promemoria parte comunque: meglio uno in più che nessuno.
- **Nessun promemoria push per la colazione**: spesso saltata volontariamente (es. digiuno
  intermittente), a differenza di pranzo e cena che restano promemoria utili. Solo un'assunzione
  di Lorenzo, non un vincolo tecnico — si aggiunge come gli altri due se in futuro serve.

- **UI mobile dell'area privata: tab bar + font di sistema + `font-size: 100%` solo sotto
  `.app-shell` (invece di riscalare tutto il sito)**: usata quasi solo da iPhone come PWA
  installata, l'area privata web-adattata (hamburger/drawer, tabelle a scroll orizzontale,
  `text-xs` reale ~9,6px per via dell'`html { font-size: 80% }` ereditato dal sito pubblico)
  non dava un feeling da app nativa. La tab bar in basso (5 slot configurabili via
  `mobileTab` in `lib/sidebar-config.ts`, fonte unica con la sidebar desktop) sostituisce
  hamburger/drawer solo sotto `md`; il font di sistema (SF su iPhone) sostituisce
  Fraunces/JetBrains Mono solo dentro `.app-shell`, scelta voluta contro la linea generale
  "mai font di sistema" per il feeling nativo. Il ripristino al 100% del font-size è scoped a
  `html:has(.app-shell)` sotto 768px invece di toccare `html` globalmente, per non
  ingrandire il sito pubblico o il desktop dell'area privata. Il resto dei moduli (Carte,
  Agenda, Allenamenti, Alimentazione) eredita queste fondamenta ma non è stato ridisegnato
  pagina per pagina in questa fase: restano backlog ordinato (vedi PR).

- **Agenti a costo zero (solo abbonamento Claude Pro)**: nessuna chiave API, nessun credito extra,
  nessun servizio a pagamento; una soluzione che costa è solo una proposta nel resoconto. Il progetto
  deve restare sostenibile con Hobby/free tier.
- **PR a rischio basso mergiate dagli agenti, con rollback automatico**: Lorenzo non deve approvare
  ogni ritocco; migration, auth, proxy, workflow e calcoli su importi restano a lui. Un deploy
  rotto genera in automatico una PR "Revert".
- **Tre turni invece di uno, su budget Sonnet**: la quota Pro basta per tutta la settimana lasciando
  spazio alle chat di Lorenzo; ogni turno lascia il sito in stato sano.
- **Mobile prima di tutto per agenti e PR**: l'area privata si usa soprattutto da iPhone (PWA),
  quindi ogni interfaccia si giudica a 390/375px prima che a desktop.
- **Issue pubbliche solo con parafrasi senza dati; testo originale solo in Supabase**: il repo è
  pubblico, chi sistema i feedback legge il testo vero via API con secret, mai dai log o dalle issue.
- **Skill di terze parti copiate nel repo, lette per intero e aggiornate a mano**: niente download
  automatici (rischio di istruzioni non controllate); provenienza in `.claude/skills/ESTERNE.md`.
- **Recupero password fuori da next-intl**: `/login/recupera-password`, `/auth/callback` e
  `/reset-password` stanno fuori da `app/[locale]/`, quindi vanno in `UNLOCALIZED_EXACT_ROUTES`,
  altrimenti `next-intl` risponde 404.
- **Modalità discreta lato client (sfocatura) invece di nascondere i dati**: gli importi restano nel
  DOM ma illeggibili a colpo d'occhio in pubblico; basta un gesto, senza cambiare le query.
- **Animazioni allo scroll solo CSS**: niente libreria, resta fluido su mobile e si spegne con
  "riduci movimento".
- **Storico prezzi carte con GET**: il tester in sola lettura non può fare POST, e una lettura non è una scrittura.
- **Next.js 16.4.6**: aggiornato per chiudere vulnerabilità note, senza cambi di API (13/11 insieme a
  supabase-js, next-intl, resend, tailwind, lucide, playwright; override di `uuid` per `exceljs`).
- **Header di sicurezza senza `script-src`**: CSP con `object-src`, `base-uri`, `frame-ancestors`,
  `form-action` in sola segnalazione, più Cross-Origin-Opener-Policy e fotocamera consentita alla stessa
  origine (scanner barcode). Una `script-src` richiederebbe nonce e renderebbe le pagine dinamiche.
- **Pagine pubbliche cacheabili dalla CDN**: niente cookie `NEXT_LOCALE` e classifica in home con un client
  anon senza cookie (`lib/supabase/anon.ts`), così l'HTML non varia per utente.
- **Tocco aptico e Vibrazione**: `lib/haptics.ts` (anche su iPhone) per pressione lunga sulla tab, serie
  completata e salvataggio pasto; interruttore in Impostazioni per spegnerlo.
- **Tira giù per aggiornare**: `components/shell/PullToRefresh.tsx` nel layout privato, solo gesto da telefono.
- **Spese, riepilogo con confronto**: entrate e uscite messe a confronto col periodo precedente
  (`lib/spese/confronto.ts`, testato).

## Cosa manca volutamente in questa fase

Collezione carte, agenda, portfolio pubblico DBZ: non ancora sviluppati, per scelta (vedi
`AGENTS.md` del progetto per il contesto).
