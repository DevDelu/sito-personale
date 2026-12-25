import type { Busta } from "./tipi.ts";

// Controlli sulla singola busta e tra una busta e l'altra. Puri: si rifanno a ogni
// apertura della pagina, nel database restano solo i dati letti.

export type Avviso = {
  mese: string;
  tipo: Busta["tipo"];
  // "errore": un conto non torna. "attenzione": da guardare. "nota": piccola o già sistemata.
  livello: "errore" | "attenzione" | "nota";
  titolo: string;
  testo: string;
};

const cent = (n: number) => Math.round(n * 100) / 100;
const it = (n: number) => cent(n).toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const euro = (n: number) => `${cent(n).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const diversi = (a: number, b: number, tolleranza = 0.03) => Math.abs(a - b) > tolleranza;
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

export function nomeMese(mese: string): string {
  return `${MESI[Number(mese.slice(5, 7)) - 1]} ${mese.slice(0, 4)}`;
}

export function ordina(buste: Busta[]): Busta[] {
  // La tredicesima arriva prima della busta di dicembre.
  return [...buste].sort((a, b) => a.mese.localeCompare(b.mese) || (a.tipo === "mensile" ? 1 : 0) - (b.tipo === "mensile" ? 1 : 0));
}

export function controllaBusta(b: Busta): Avviso[] {
  const out: Avviso[] = [];
  const errore = (titolo: string, testo: string) => out.push({ mese: b.mese, tipo: b.tipo, livello: "errore", titolo, testo });
  const somma = (campo: "competenza" | "trattenuta") => cent(b.voci.reduce((s, v) => s + (v.figurativa ? 0 : (v[campo] ?? 0)), 0));
  const importo = (codice: string) => b.voci.filter((v) => v.codice === codice).reduce((s, v) => s + (v.trattenuta ?? v.competenza ?? v.base ?? 0), 0);

  if (diversi(somma("competenza"), b.totaleCompetenze))
    errore("Le competenze non tornano", `Le voci fanno ${euro(somma("competenza"))}, la busta dice ${euro(b.totaleCompetenze)}.`);
  if (diversi(somma("trattenuta"), b.totaleTrattenute))
    errore("Le trattenute non tornano", `Le voci fanno ${euro(somma("trattenuta"))}, la busta dice ${euro(b.totaleTrattenute)}.`);
  const netto = cent(b.totaleCompetenze - b.totaleTrattenute + b.arrotondamento);
  if (diversi(netto, b.netto)) errore("Il netto non torna", `Dai totali viene ${euro(netto)}, la busta dice ${euro(b.netto)}.`);

  for (const v of b.voci) {
    if (v.unita !== "%" || v.base === null || v.quantita === null || v.trattenuta === null) continue;
    const atteso = (v.base * v.quantita) / 100;
    if (diversi(atteso, v.trattenuta)) errore(`${v.descrizione}: importo diverso`, `Il ${it(v.quantita)}% di ${euro(v.base)} fa ${euro(atteso)}, ne risultano ${euro(v.trattenuta)}.`);
  }

  if (b.voci.some((v) => v.codice === "F02010") && b.voci.some((v) => v.codice === "F03020")) {
    const atteso = Math.max(0, importo("F02010") - importo("F02500") - importo("F02801"));
    if (diversi(atteso, importo("F03020"))) errore("L'IRPEF non torna", `Tolti gli sconti viene ${euro(atteso)}, ne hanno trattenuti ${euro(importo("F03020"))}.`);
  }

  for (const [nome, r, unita] of [["Ferie", b.ferie, "giorni"], ["Permessi", b.permessi, "ore"]] as const) {
    if (r && diversi(r.residuo + r.maturato - r.goduto, r.saldo))
      errore(`${nome}: il saldo non torna`, `Dovrebbero restare ${it(r.residuo + r.maturato - r.goduto)} ${unita}, la busta dice ${it(r.saldo)}.`);
  }
  return out;
}

// Ferie e permessi goduti da inizio anno contro le assenze segnate nei calendari. Serve
// l'anno senza buchi; un residuo dell'anno prima che sale è una restituzione.
function controllaAssenze(anno: Busta[]): Avviso[] {
  const out: Avviso[] = [];
  const casi = [
    { nome: "Ferie", campo: "ferie", codice: "FE", unita: "giorni", conta: (ore: number) => ore / 8 },
    { nome: "Permessi", campo: "permessi", codice: "RL", unita: "ore", conta: (ore: number) => ore },
  ] as const;
  for (const c of casi) {
    let segnate = 0;
    let residuo: number | null = null;
    let precedente: string | null = null;
    const scarti: { b: Busta; scarto: number }[] = [];
    for (const b of anno) {
      const r = b[c.campo];
      const continua: boolean = precedente === null || Number(b.mese.slice(5, 7)) === Number(precedente.slice(5, 7)) + 1;
      if (!r || !continua || (!b.presenze && r.goduto > 0)) break;
      residuo ??= r.residuo;
      segnate += (b.presenze?.assenze ?? []).filter((a) => a.codice === c.codice).reduce((s, a) => s + c.conta(a.ore), 0);
      const scarto = cent(r.goduto - (r.residuo - residuo) - segnate);
      // Prima busta caricata a anno iniziato: non si può sapere cosa c'era prima.
      if (precedente === null && Math.abs(scarto) > 0.03) break;
      scarti.push({ b, scarto });
      precedente = b.mese;
    }
    // Un avviso quando lo scarto nasce, non a ogni busta finché resta uguale.
    scarti.forEach(({ b, scarto }, i) => {
      if (Math.abs(scarto) <= 0.03 || Math.abs(scarto - (scarti[i - 1]?.scarto ?? 0)) <= 0.03) return;
      // Uno scarto che si riduce è una correzione in corso, non un problema nuovo.
      if (Math.abs(scarto) < Math.abs(scarti[i - 1]?.scarto ?? 0)) return;
      const sistemata = scarti.slice(i + 1).find((s) => Math.abs(s.scarto) <= 0.03);
      const quanto = `${it(Math.abs(scarto))} ${c.unita} ${scarto > 0 ? "in più" : "in meno"}`;
      out.push({
        mese: b.mese,
        tipo: b.tipo,
        livello: sistemata ? "nota" : "attenzione",
        titolo: sistemata ? `${c.nome}: scarto già sistemato` : `${c.nome}: non tornano con le assenze`,
        testo: `La busta ne conta ${quanto} rispetto al calendario delle presenze.${sistemata ? ` Tutto a posto dalla busta di ${nomeMese(sistemata.b.mese)}.` : " Chiedi all'ufficio paghe."}`,
      });
    });
  }
  return out;
}

export function controllaTutte(buste: Busta[]): Avviso[] {
  const ordinate = ordina(buste);
  const mensili = ordinate.filter((b) => b.tipo === "mensile");
  const out = ordinate.flatMap(controllaBusta);

  mensili.forEach((b, i) => {
    const nota = (titolo: string, testo: string) => out.push({ mese: b.mese, tipo: b.tipo, livello: "nota", titolo, testo });
    // Un contributo presente nella busta prima e in quella dopo, ma non in questa.
    const prima = mensili[i - 1];
    const dopo = mensili[i + 1];
    if (prima && dopo) {
      for (const v of prima.voci.filter((x) => x.unita === "%")) {
        if (b.voci.some((x) => x.codice === v.codice) || !dopo.voci.some((x) => x.codice === v.codice)) continue;
        const base = b.voci.find((x) => x.unita === "%")?.base ?? 0;
        nota(`${v.descrizione} non trattenuto`, `C'è nelle buste vicine ma non qui: circa ${euro((base * (v.quantita ?? 0)) / 100)} che potrebbero recuperare più avanti.`);
      }
    }
    const buoni = b.voci.find((v) => v.codice === "001040")?.quantita ?? null;
    if (buoni !== null && b.presenze && buoni !== b.presenze.giorniLavorati) {
      const d = buoni - b.presenze.giorniLavorati;
      nota("Buoni pasto diversi dai giorni", `${it(buoni)} buoni per ${b.presenze.giorniLavorati} giorni lavorati: ${it(Math.abs(d))} ${d > 0 ? "in più" : "in meno"}.`);
    }
  });

  for (const anno of new Set(mensili.map((b) => b.mese.slice(0, 4)))) out.push(...controllaAssenze(mensili.filter((b) => b.mese.startsWith(anno))));

  const peso = { errore: 0, attenzione: 1, nota: 2 };
  return out.sort((a, b) => peso[a.livello] - peso[b.livello] || b.mese.localeCompare(a.mese));
}

// Mesi senza busta tra la prima e l'ultima caricata.
export function mesiMancanti(buste: Busta[]): string[] {
  const presenti = new Set(buste.filter((b) => b.tipo === "mensile").map((b) => b.mese));
  const ordinati = [...presenti].sort();
  if (ordinati.length < 2) return [];
  const out: string[] = [];
  let [anno, mese] = ordinati[0].split("-").map(Number);
  for (;;) {
    const iso = `${anno}-${String(mese).padStart(2, "0")}-01`;
    if (iso >= ordinati.at(-1)!) return out;
    if (!presenti.has(iso)) out.push(iso);
    mese += 1;
    if (mese > 12) [anno, mese] = [anno + 1, 1];
  }
}
