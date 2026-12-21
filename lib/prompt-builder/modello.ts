// Composizione dei prompt del Prompt Builder (puro, testabile con node:test).
// Ripreso fedelmente dall'artefatto "Prompt Builder PMO" (docs/riferimenti/
// prompt-builder-riferimento.html): preset dei deliverable, modello Gemini a
// sezioni in grassetto, modello Claude a tag XML, istruzioni di rifinitura.

export type Target = "gemini" | "claude";

export type Progetto = {
  id: string;
  nome: string;
  cliente: string | null;
  riservato: boolean;
  obiettivo_perimetro: string | null;
  fase_stato: string | null;
  vincoli: string | null;
  glossario: string | null;
  stile_cliente: string | null;
  note: string | null;
};

export type Persona = {
  id: string;
  progetto_id: string;
  nome: string;
  ruolo: string | null;
  organizzazione: string | null;
  rapporto: string | null;
  note: string | null;
};

export type Documento = { id: string; progetto_id: string; nome: string; testo: string };

export type Brief = {
  target: Target;
  deliverable: string;
  progetto: Progetto | null;
  persone: Persona[];
  documenti: Documento[];
  richiesta: string;
  materiale: string;
  lingua: string;
  tono: string;
  lunghezza: string;
  formato: string;
  domandePrima: boolean;
  controlloQualita: boolean;
  nienteInventato: boolean;
};

export const PROFILO_DEFAULT =
  "un PMO (Project Management Officer) di una società di consulenza IT, che coordina progetti, stakeholder e fornitori per clienti corporate";

export const MAX_DOCUMENTO = 60_000;
// Caratteri di ogni documento che entrano nel prompt.
const MAX_IN_PROMPT = 20_000;

export const SEGNAPOSTO_MATERIALE = "{{MATERIALE}}";
export const SEGNAPOSTO_DOCUMENTI = "{{DOCUMENTI}}";

export type Deliverable = { k: string; l: string; who: string; st: string[]; qa: string[] };

export const DELIVERABLE: Deliverable[] = [
  { k: "sal", l: "Report / SAL", who: "un PMO senior esperto di reporting di progetto", st: ["Sintesi esecutiva con stato complessivo (verde, giallo, rosso) e il motivo", "Avanzamento rispetto al piano: milestone, percentuale di completamento, scostamenti", "Attività completate nel periodo e attività previste nel prossimo", "Rischi e issue aperti con impatto, owner e azione", "Decisioni o supporto richiesti al destinatario"], qa: ["Ogni stato è motivato da un fatto", "Rischi e azioni hanno sempre un owner", "Si legge in due minuti"] },
  { k: "verbale", l: "Verbale riunione", who: "un PMO che redige verbali chiari e operativi", st: ["Dati della riunione: data, partecipanti, obiettivo", "Punti discussi, in sintesi", "Decisioni prese", "Azioni in tabella: cosa, owner, scadenza", "Prossimi passi e prossimo incontro"], qa: ["Nessuna azione senza owner e scadenza", "Le decisioni sono separate dalle discussioni", "Nessuna informazione che non sia negli appunti"] },
  { k: "email", l: "Email", who: "un PMO che scrive email professionali efficaci", st: ["Oggetto chiaro e specifico", "Messaggio chiave nelle prime due righe", "Dettagli essenziali, in punti se sono più di tre", "Richiesta o call to action, con scadenza se serve", "Chiusura adatta al destinatario"], qa: ["Il destinatario capisce cosa deve fare senza rileggere", "Il tono è adatto al rapporto con il destinatario", "Sotto le 200 parole, salvo necessità"] },
  { k: "slide", l: "Presentazione", who: "un consulente esperto di presentazioni per comitati e management", st: ["Storyline: una frase per slide con il messaggio (titolo-azione)", "Per ogni slide: titolo, 3-5 punti, visual suggerito (grafico, tabella, schema)", "Slide iniziale con l'obiettivo e slide finale con decisioni e prossimi passi", "Note per lo speaker sulle slide chiave"], qa: ["Un solo messaggio per slide", "I titoli letti in fila raccontano la storia", "Ogni numero ha fonte e periodo"] },
  { k: "excel", l: "Excel / tracker", who: "un PMO esperto di fogli di calcolo e controllo di progetto", st: ["Fogli necessari e scopo di ciascuno", "Colonne con nome, tipo di dato e formato", "Formule e calcoli, scritti per esteso", "Convalide, elenchi a discesa e formattazione condizionale", "Alcune righe di esempio realistiche"], qa: ["Le formule funzionano così come sono scritte", "Nessuna colonna ridondante", "Si usa subito senza modifiche"] },
  { k: "piano", l: "Piano di progetto", who: "un project manager esperto di pianificazione", st: ["Obiettivi e perimetro, incluso cosa è escluso", "WBS: fasi, attività, deliverable", "Milestone con date e dipendenze", "Ruoli e responsabilità (RACI)", "Rischi principali e assunzioni"], qa: ["Ogni attività ha un owner", "Le date sono coerenti con le dipendenze", "Le assunzioni sono dichiarate"] },
  { k: "raid", l: "RAID log", who: "un PMO esperto di governance e gestione dei rischi", st: ["Tabella con tipo (rischio, assunzione, issue, dipendenza), descrizione, impatto, probabilità, owner, azione, scadenza, stato", "Ordine per priorità", "Sintesi delle tre voci più critiche"], qa: ["Descrizioni specifiche, non generiche", "Priorità coerente con impatto e probabilità", "Owner sempre presente"] },
  { k: "analisi", l: "Documento / analisi", who: "un business analyst senior", st: ["Contesto e obiettivo", "Situazione attuale e situazione desiderata", "Requisiti o raccomandazioni numerati", "Impatti, rischi e prerequisiti", "Prossimi passi"], qa: ["Requisiti verificabili", "Fatti separati dalle proposte", "Linguaggio comprensibile al destinatario"] },
  { k: "comunicazione", l: "Comunicazione aziendale", who: "un esperto di comunicazione interna", st: ["Titolo e messaggio principale", "Perché è importante per chi legge", "Cosa cambia, quando e cosa deve fare", "Contatti e supporto"], qa: ["Comprensibile a tutti i dipendenti", "Nessun gergo tecnico non spiegato", "Call to action chiara"] },
  { k: "libero", l: "Altro", who: "un consulente esperto di gestione progetti", st: [], qa: ["Risponde esattamente alla richiesta", "Nessuna informazione inventata"] },
];

export const FORMATI: Record<Target, string[]> = {
  gemini: ["Testo in chat", "Google Docs", "Google Slides", "Google Sheets", "Email in Gmail"],
  claude: ["Testo in chat", "Documento", "Presentazione", "Foglio di calcolo", "File Word", "File Excel", "File PowerPoint"],
};

const NOTE_FORMATO: Record<string, string> = {
  "Testo in chat": "Rispondi direttamente in chat, con titoli ed elenchi leggibili.",
  "Google Docs": "Scrivi il testo pronto da incollare in un Google Doc, con titoli, elenchi e tabelle.",
  "Google Slides": "Scrivi il contenuto slide per slide, pronto da trasferire in Google Slides.",
  "Google Sheets": "Restituisci tabelle con intestazioni e formule compatibili con Google Sheets.",
  "Email in Gmail": "Scrivi oggetto e corpo pronti da incollare in Gmail.",
  Documento: "Crea un documento completo e ben strutturato.",
  Presentazione: "Crea una presentazione slide per slide.",
  "Foglio di calcolo": "Crea un foglio di calcolo con formule funzionanti.",
  "File Word": "Consegna un file Word (.docx).",
  "File Excel": "Consegna un file Excel (.xlsx) con formule funzionanti.",
  "File PowerPoint": "Consegna un file PowerPoint (.pptx).",
};

export const LINGUE = ["Italiano", "Inglese"];
export const TONI = ["Professionale", "Formale", "Diretto", "Istituzionale", "Cordiale"];
export const LUNGHEZZE = ["Sintetica", "Media", "Dettagliata"];

export const nomeTarget = (t: Target) => (t === "gemini" ? "Gemini" : "Claude");

export function deliverableDa(k: string): Deliverable {
  return DELIVERABLE.find((d) => d.k === k) ?? DELIVERABLE[DELIVERABLE.length - 1];
}

export function contesto(b: Pick<Brief, "progetto" | "persone" | "documenti" | "materiale">) {
  const p = b.progetto;
  const righe: string[] = [];
  if (p) {
    righe.push("Progetto: " + p.nome + (p.cliente ? " (cliente: " + p.cliente + ")" : ""));
    const campi: [keyof Progetto, string][] = [
      ["obiettivo_perimetro", "Obiettivo e perimetro"],
      ["fase_stato", "Fase e stato"],
      ["vincoli", "Vincoli"],
      ["glossario", "Glossario e sigle"],
      ["stile_cliente", "Stile e preferenze del cliente"],
      ["note", "Altre note"],
    ];
    for (const [k, l] of campi) if (p[k]) righe.push(l + ": " + p[k]);
  }
  const persone = b.persone
    .map(
      (a) =>
        "- " + a.nome + (a.ruolo ? " — " + a.ruolo : "") + (a.organizzazione ? ", " + a.organizzazione : "") +
        (a.rapporto ? " (" + a.rapporto + ")" : "") + (a.note ? ". " + a.note : ""),
    )
    .join("\n");
  const documenti = b.documenti
    .map(
      (d) =>
        "--- " + d.nome + " ---\n" + d.testo.slice(0, MAX_IN_PROMPT) +
        (d.testo.length > MAX_IN_PROMPT ? "\n[…documento troncato]" : ""),
    )
    .join("\n\n");
  return { progetto: righe.join("\n"), persone, materiale: b.materiale || "", documenti };
}

// Compone il prompt dal modello. Con `segnaposto` materiale e documenti
// restano {{MATERIALE}} e {{DOCUMENTI}}: è la bozza che va all'AI.
export function componi(b: Brief, profilo: string, segnaposto = false): string {
  const d = deliverableDa(b.deliverable);
  const c = contesto(b);
  const mat = c.materiale ? (segnaposto ? SEGNAPOSTO_MATERIALE : c.materiale) : "";
  const docs = c.documenti ? (segnaposto ? SEGNAPOSTO_DOCUMENTI : c.documenti) : "";
  const regole: string[] = [];
  if (b.nienteInventato) regole.push("Usa solo le informazioni fornite. Se manca un dato essenziale scrivi [DA VERIFICARE: …] invece di inventarlo.");
  if (b.domandePrima) regole.push("Prima di scrivere fammi al massimo 5 domande su ciò che manca o è ambiguo, poi aspetta le mie risposte.");
  regole.push("Lingua dell'output: " + b.lingua.toLowerCase() + ". Tono: " + b.tono.toLowerCase() + ". Lunghezza: " + b.lunghezza.toLowerCase() + ".");
  if (b.persone.length) regole.push("Adatta contenuto e linguaggio alle persone indicate e a ciò che interessa a ciascuna.");
  const struttura = d.st.map((s, i) => i + 1 + ". " + s).join("\n");
  const qa = b.controlloQualita ? d.qa.map((s) => "- " + s).join("\n") : "";
  const chi = "Agisci come " + d.who + ". Lavori con " + (profilo.trim() || PROFILO_DEFAULT) + ".";
  const compito = (b.richiesta.trim() || "[DA COMPLETARE: descrivi cosa ti serve]") + "\nDeliverable: " + d.l + ".";
  const formato = NOTE_FORMATO[b.formato] ?? "";
  const elencoRegole = regole.map((r) => "- " + r).join("\n");

  if (b.target === "gemini") {
    return [
      "**Persona**\n" + chi,
      "**Compito**\n" + compito,
      "**Contesto**\n" + (c.progetto || "Nessun contesto di progetto.") + (c.persone ? "\n\nPersone coinvolte:\n" + c.persone : ""),
      mat && "**Materiale da usare**\n" + mat,
      docs && "**Documenti di riferimento**\n" + docs,
      "**Formato**\n" + (struttura ? "Struttura:\n" + struttura + "\n\n" : "") + formato,
      "**Regole**\n" + elencoRegole,
      qa && "**Prima di consegnare, verifica che:**\n" + qa,
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  const tag = (n: string, v: string) => (v ? "<" + n + ">\n" + v + "\n</" + n + ">" : "");
  return [
    chi,
    tag("compito", compito),
    tag("contesto_progetto", c.progetto),
    tag("persone_coinvolte", c.persone),
    tag("materiale", mat),
    tag("documenti", docs),
    tag("struttura", struttura),
    tag("formato", formato),
    tag("regole", elencoRegole),
    tag("controllo_qualita", qa),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Rimette materiale e documenti al posto dei segnaposto nella risposta
// dell'AI; se l'AI li ha persi, li aggiunge in fondo nella sezione giusta.
export function riempi(prompt: string, b: Brief): string {
  const c = contesto(b);
  const gemini = b.target === "gemini";
  let p = prompt;
  const metti = (segnaposto: string, valore: string, titolo: string, tag: string) => {
    if (!valore) {
      p = p.split(segnaposto).join("");
      return;
    }
    if (p.includes(segnaposto)) p = p.split(segnaposto).join(valore);
    else p += "\n\n" + (gemini ? "**" + titolo + "**\n" + valore : "<" + tag + ">\n" + valore + "\n</" + tag + ">");
  };
  metti(SEGNAPOSTO_MATERIALE, c.materiale, "Materiale da usare", "materiale");
  metti(SEGNAPOSTO_DOCUMENTI, c.documenti, "Documenti di riferimento", "documenti");
  return p.replace(/\n{3,}/g, "\n\n").trim();
}

export const stileTarget = (t: Target) =>
  t === "gemini"
    ? "Usa la struttura consigliata da Google per Gemini: sezioni in grassetto Persona, Compito, Contesto, Formato, poi Regole e verifica finale. Frasi brevi e imperative."
    : "Usa tag XML per separare istruzioni, contesto e dati, con le istruzioni prima dei dati lunghi.";

export function istruzioniRifinitura(t: Target): string {
  const n = nomeTarget(t);
  return (
    "Sei un esperto di prompt engineering. Un PMO ti dà la bozza di un prompt da usare con " + n +
    ". Riscrivila perché " + n + " produca al primo tentativo il deliverable più fedele e utilizzabile possibile.\nRegole:\n" +
    "- Mantieni tutti i fatti, i nomi, i ruoli, i vincoli e le regole della bozza. Non inventare dati di progetto.\n" +
    "- Rendi il compito specifico: scopo del deliverable, destinatario, cosa deve ottenere chi lo legge.\n" +
    "- Adatta struttura e criteri di qualità al tipo di deliverable e alle persone coinvolte.\n" +
    "- Se manca un'informazione essenziale, aggiungi nel punto giusto una riga [DA COMPLETARE: …].\n" +
    "- " + stileTarget(t) + "\n" +
    "- Lascia i segnaposto {{MATERIALE}} e {{DOCUMENTI}} esattamente così, ciascuno su una riga da solo, nella sezione adatta. Se non ci sono, non aggiungerli.\n" +
    "- Scrivi le istruzioni in italiano; la lingua dell'output resta quella indicata nella bozza.\n" +
    "- Rispondi solo con il prompt finale, senza introduzioni né commenti."
  );
}

// Contesto di progetto da aggiungere a un prompt esistente ("Migliora").
export function contestoAggiuntivo(t: Target, progetto: Progetto | null, persone: Persona[]): string {
  if (!progetto) return "";
  const c = contesto({ progetto, persone, documenti: [], materiale: "" });
  if (t === "gemini") return "**Contesto del progetto**\n" + c.progetto + (c.persone ? "\n\nPersone coinvolte:\n" + c.persone : "");
  return (
    "<contesto_progetto>\n" + c.progetto + "\n</contesto_progetto>" +
    (c.persone ? "\n\n<persone_coinvolte>\n" + c.persone + "\n</persone_coinvolte>" : "")
  );
}

export function istruzioniMigliora(t: Target, extra: string, motivo: string, originale: string): string {
  const n = nomeTarget(t);
  return (
    "Sei un esperto di prompt engineering per " + n + ". Migliora il prompt qui sotto perché " + n +
    " dia a un PMO un risultato più fedele e subito utilizzabile. Mantieni intento e fatti, non inventare dati. Rendi espliciti obiettivo, destinatario, struttura dell'output, vincoli e criteri di qualità; segna con [DA COMPLETARE: …] ciò che manca. " +
    stileTarget(t) +
    " Se c'è un contesto di progetto, integralo nel prompt. Rispondi con il prompt migliorato, poi una riga con solo ---, poi al massimo tre punti brevi su cosa hai cambiato e perché." +
    (extra ? "\n\n" + extra : "") +
    (motivo ? "\n\n<cosa_non_funziona>\n" + motivo + "\n</cosa_non_funziona>" : "") +
    "\n\n<prompt_originale>\n" + originale + "\n</prompt_originale>"
  );
}

// Divide la risposta di "Migliora": prompt sopra la riga ---, note sotto.
export function dividiMigliorato(testo: string): { prompt: string; note: string } {
  const [prompt, ...resto] = testo.split(/\n---\s*\n/);
  return { prompt: prompt.trim(), note: resto.join("\n").trim() };
}
