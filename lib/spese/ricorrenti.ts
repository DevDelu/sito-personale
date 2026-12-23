// Rilevamento deterministico delle uscite ricorrenti (abbonamenti, canoni,
// rate). Funzione pura, nessuna AI né categorizzazione server: raggruppa per
// titolo normalizzato e controlla regolarità di intervallo e stabilità
// dell'importo. Solo lettura, nessun accesso al database.

export type Cadenza = "settimanale" | "mensile" | "annuale";

export type SpesaGrezza = { titolo: string | null; importo: number; data: string };

export type Ricorrente = {
  /** titolo normalizzato: identifica il gruppo e le correzioni di Lorenzo */
  chiave: string;
  titolo: string;
  cadenza: Cadenza;
  importoTipico: number;
  ultimaData: string;
  prossimaData: string;
  costoAnnuo: number;
  importoAumentato: boolean;
  occorrenze: number;
  /** ultimi addebiti trovati, dal più recente */
  addebiti: { data: string; importo: number }[];
  correzione?: CorrezioneRicorrente;
  /** bolletta: cadenza regolare ma importo diverso ogni volta */
  variabile?: boolean;
  /** aggiunta da Lorenzo: tante spese piccole (mensa, caselli), conta la media al mese */
  abituale?: boolean;
};

// Correzioni di Lorenzo (tabella ricorrenti_correzioni, migration 047): null = vale
// quello che Radar ha trovato nei movimenti.
export type CorrezioneRicorrente = {
  chiave: string;
  nome: string | null;
  importo: number | null;
  cadenza: Cadenza | null;
  prossima: string | null;
  nascosta: boolean;
  /** la vuole tra le ricorrenti anche se Radar non la riconosce da solo */
  aggiunta: boolean;
  /** è la stessa spesa di quest'altra chiave (es. l'esercente ha cambiato nome) */
  unita_a: string | null;
};

type Regola = {
  /** giorni nominali tra due addebiti */
  periodo: number;
  /** intervallo minimo/massimo (in giorni) per classificare la cadenza */
  minimo: number;
  maxIntervallo: number;
  /** tolleranza in giorni sul primo multiplo */
  tolleranza: number;
  /** quanti periodi consecutivi saltati sono ammessi (1 = nessuno) */
  maxMultiplo: number;
  /** giorni di grazia dopo la data attesa prima di considerarla terminata */
  grazia: number;
  /** addebiti in 12 mesi */
  perAnno: number;
};

const REGOLE: Record<Cadenza, Regola> = {
  settimanale: { periodo: 7, minimo: 5, maxIntervallo: 9, tolleranza: 2, maxMultiplo: 2, grazia: 7, perAnno: 52 },
  mensile: { periodo: 30.44, minimo: 26, maxIntervallo: 34, tolleranza: 3, maxMultiplo: 3, grazia: 35, perAnno: 12 },
  annuale: { periodo: 365, minimo: 355, maxIntervallo: 375, tolleranza: 5, maxMultiplo: 1, grazia: 30, perAnno: 1 },
};

const MIN_OCCORRENZE = 3;
const SOGLIA_STABILITA = 0.1;
const MAX_AUMENTO = 0.5;
// Bollette: stesso esercente ogni mese, importo che oscilla entro il 40%.
const SOGLIA_BOLLETTA = 0.4;
const MIN_BOLLETTE = 4;
const EPSILON = 0.005;

export function normalizzaTitolo(titolo: string): string {
  return titolo.toLowerCase().replace(/\d+/g, "").replace(/\s+/g, " ").trim();
}

// Titolo leggibile: le banche scrivono "ADDEBITO DIRETTO DISPOSTO A FAVORE DI … MANDATO …".
export function titoloPulito(titolo: string): string {
  const t = titolo
    .replace(/^addebito diretto disposto a favore di\s+/i, "")
    .replace(/^bonifico (istantaneo )?da voi disposto a favore di\s+/i, "")
    .replace(/\s+mandato\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return t || titolo.trim();
}

function giorni(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
}

function mediana(valori: number[]): number {
  const v = [...valori].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function arrotonda(n: number): number {
  return Math.round(n * 100) / 100;
}

function classifica(intervalli: number[]): Cadenza | null {
  const minimo = Math.min(...intervalli);
  for (const c of Object.keys(REGOLE) as Cadenza[]) {
    const r = REGOLE[c];
    if (minimo >= r.minimo && minimo <= r.maxIntervallo) return c;
  }
  return null;
}

function intervalloAmmesso(intervallo: number, r: Regola): boolean {
  const k = Math.round(intervallo / r.periodo);
  if (k < 1 || k > r.maxMultiplo) return false;
  return Math.abs(intervallo - k * r.periodo) <= r.tolleranza + (k - 1);
}

/** Somma `n` mesi a una data ISO, riducendo il giorno se il mese è più corto. */
export function aggiungiMesi(iso: string, n: number): string {
  const [a, m, g] = iso.split("-").map(Number);
  const totale = a * 12 + (m - 1) + n;
  const anno = Math.floor(totale / 12);
  const mese = totale % 12;
  const ultimo = new Date(Date.UTC(anno, mese + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anno, mese, Math.min(g, ultimo))).toISOString().slice(0, 10);
}

function prossimaDopo(ultima: string, cadenza: Cadenza): string {
  if (cadenza === "settimanale") return new Date((giorni(ultima) + 7) * 86_400_000).toISOString().slice(0, 10);
  return aggiungiMesi(ultima, cadenza === "mensile" ? 1 : 12);
}

export function trovaRicorrenti(spese: SpesaGrezza[], oggiIso: string): Ricorrente[] {
  const gruppi = new Map<string, { titolo: string; ultimaData: string; righe: { data: string; importo: number }[] }>();

  for (const s of spese) {
    if (!s.titolo || !(s.importo > 0) || !s.data) continue;
    const chiave = normalizzaTitolo(s.titolo);
    if (!chiave) continue;
    const g = gruppi.get(chiave) ?? { titolo: titoloPulito(s.titolo), ultimaData: "", righe: [] };
    g.righe.push({ data: s.data, importo: s.importo });
    // Mostra il titolo dell'addebito più recente.
    if (s.data >= g.ultimaData) {
      g.ultimaData = s.data;
      g.titolo = titoloPulito(s.titolo);
    }
    gruppi.set(chiave, g);
  }

  const risultati: Ricorrente[] = [];
  const oggi = giorni(oggiIso);

  for (const [chiave, g] of gruppi) {
    if (g.righe.length < MIN_OCCORRENZE) continue;
    const righe = [...g.righe].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));

    const intervalli: number[] = [];
    for (let i = 1; i < righe.length; i++) intervalli.push(giorni(righe[i].data) - giorni(righe[i - 1].data));

    const cadenza = classifica(intervalli);
    if (!cadenza) continue;
    const regola = REGOLE[cadenza];
    if (!intervalli.every((i) => intervalloAmmesso(i, regola))) continue;

    // Importo: gli addebiti precedenti devono essere stabili; l'ultimo può
    // essere un aumento (segnalato) ma non un valore scollegato.
    const precedenti = righe.slice(0, -1).map((r) => r.importo);
    const medianaPrec = mediana(precedenti);
    const ultimo = righe[righe.length - 1];
    const stabile =
      precedenti.every((i) => Math.abs(i - medianaPrec) <= medianaPrec * SOGLIA_STABILITA) &&
      ultimo.importo >= medianaPrec * (1 - SOGLIA_STABILITA) &&
      ultimo.importo <= medianaPrec * (1 + MAX_AUMENTO);
    const medianaTutti = mediana(righe.map((r) => r.importo));
    const variabile =
      !stabile &&
      cadenza === "mensile" &&
      righe.length >= MIN_BOLLETTE &&
      righe.every((r) => Math.abs(r.importo - medianaTutti) <= medianaTutti * SOGLIA_BOLLETTA);
    if (!stabile && !variabile) continue;

    const importoAumentato = stabile && ultimo.importo > medianaPrec + EPSILON;
    const importoTipico = arrotonda(importoAumentato ? ultimo.importo : medianaTutti);

    const prossimaData = prossimaDopo(ultimo.data, cadenza);
    // Attesa scaduta da oltre il periodo di grazia: probabilmente disdetta.
    if (giorni(prossimaData) + regola.grazia < oggi) continue;

    risultati.push({
      chiave,
      titolo: g.titolo,
      cadenza,
      importoTipico,
      ultimaData: ultimo.data,
      prossimaData,
      costoAnnuo: arrotonda(importoTipico * regola.perAnno),
      importoAumentato,
      occorrenze: righe.length,
      addebiti: righe.slice(-6).reverse(),
      ...(variabile ? { variabile } : {}),
    });
  }

  return risultati.sort((a, b) =>
    a.prossimaData < b.prossimaData ? -1 : a.prossimaData > b.prossimaData ? 1 : a.titolo.localeCompare(b.titolo)
  );
}

// Applica le correzioni: le nascoste escono dall'elenco (e dal totale). La data
// corretta a mano vale finché non arriva un addebito uguale o successivo, poi si
// torna a quella calcolata.
export function applicaCorrezioni(
  trovate: Ricorrente[],
  correzioni: CorrezioneRicorrente[]
): { attive: Ricorrente[]; nascoste: Ricorrente[] } {
  const per = new Map(correzioni.map((c) => [c.chiave, c]));
  const attive: Ricorrente[] = [];
  const nascoste: Ricorrente[] = [];
  for (const r of trovate) {
    const c = per.get(r.chiave);
    if (!c) {
      attive.push(r);
      continue;
    }
    const cadenza = c.cadenza ?? r.cadenza;
    const importoTipico = c.importo ?? r.importoTipico;
    const nuova: Ricorrente = {
      ...r,
      titolo: c.nome ?? r.titolo,
      cadenza,
      importoTipico,
      prossimaData: c.prossima && c.prossima > r.ultimaData ? c.prossima : prossimaDopo(r.ultimaData, cadenza),
      costoAnnuo: arrotonda(importoTipico * REGOLE[cadenza].perAnno),
      importoAumentato: c.importo === null && r.importoAumentato,
      correzione: c,
    };
    (c.nascosta ? nascoste : attive).push(nuova);
  }
  attive.sort((a, b) => a.prossimaData.localeCompare(b.prossimaData) || a.titolo.localeCompare(b.titolo));
  return { attive, nascoste };
}

// Tutte le spese raggruppate per esercente (almeno due volte), per farle scegliere a
// Lorenzo. `probabile`: in almeno 3 mesi diversi e ancora viva negli ultimi 75 giorni.
export type GruppoSpese = {
  chiave: string;
  titolo: string;
  volte: number;
  alMese: number;
  ultimaData: string;
  probabile: boolean;
  addebiti: { data: string; importo: number }[];
};

export function gruppiSpese(spese: SpesaGrezza[], oggiIso: string): GruppoSpese[] {
  const per = new Map<string, { titolo: string; ultimaData: string; righe: { data: string; importo: number }[] }>();
  for (const s of spese) {
    const chiave = s.titolo && s.importo > 0 && s.data ? normalizzaTitolo(s.titolo) : "";
    if (!chiave) continue;
    const g = per.get(chiave) ?? { titolo: "", ultimaData: "", righe: [] };
    g.righe.push({ data: s.data, importo: s.importo });
    if (s.data >= g.ultimaData) {
      g.ultimaData = s.data;
      g.titolo = titoloPulito(s.titolo!);
    }
    per.set(chiave, g);
  }
  return [...per]
    .filter(([, g]) => g.righe.length >= 2)
    .map(([chiave, g]) => {
      const mesi = new Set(g.righe.map((r) => r.data.slice(0, 7))).size;
      const righe = [...g.righe].sort((a, b) => b.data.localeCompare(a.data));
      return {
        chiave,
        titolo: g.titolo,
        volte: righe.length,
        // Media dei mesi in cui la spesa c'è stata.
        alMese: arrotonda(righe.reduce((t, r) => t + r.importo, 0) / mesi),
        ultimaData: g.ultimaData,
        probabile: mesi >= 3 && giorni(oggiIso) - giorni(g.ultimaData) <= 75,
        addebiti: righe.slice(0, 6),
      };
    })
    .sort((a, b) => b.volte - a.volte || a.titolo.localeCompare(b.titolo));
}

// Le chiavi unite a un'altra diventano quella (un solo passaggio: niente catene).
function unisci(spese: SpesaGrezza[], correzioni: CorrezioneRicorrente[]): SpesaGrezza[] {
  const alias = new Map(correzioni.filter((c) => c.unita_a && c.unita_a !== c.chiave).map((c) => [c.chiave, c.unita_a!]));
  if (!alias.size) return spese;
  return spese.map((s) => {
    const verso = s.titolo ? alias.get(normalizzaTitolo(s.titolo)) : undefined;
    return verso ? { ...s, titolo: verso } : s;
  });
}

// Tutto quello che serve alle pagine delle ricorrenti: quelle attive, quelle tolte, le
// probabili da confermare e il resto degli esercenti.
export function elencoRicorrenti(grezze: SpesaGrezza[], correzioni: CorrezioneRicorrente[], oggiIso: string) {
  const spese = unisci(grezze, correzioni);
  const trovate = trovaRicorrenti(spese, oggiIso);
  const gruppi = gruppiSpese(spese, oggiIso);
  const uniteAdAltre = new Set(correzioni.filter((c) => c.unita_a).map((c) => c.chiave));
  const presenti = new Set(trovate.map((r) => r.chiave));
  for (const c of correzioni) {
    if (presenti.has(c.chiave) || uniteAdAltre.has(c.chiave) || !(c.aggiunta || c.nascosta)) continue;
    const g = gruppi.find((x) => x.chiave === c.chiave);
    if (!g) continue;
    presenti.add(c.chiave);
    trovate.push({
      chiave: g.chiave,
      titolo: g.titolo,
      cadenza: "mensile",
      importoTipico: g.alMese,
      ultimaData: g.ultimaData,
      prossimaData: prossimaDopo(g.ultimaData, "mensile"),
      costoAnnuo: arrotonda(g.alMese * 12),
      importoAumentato: false,
      occorrenze: g.volte,
      addebiti: g.addebiti,
      abituale: true,
    });
  }
  const resto = gruppi.filter((g) => !presenti.has(g.chiave));
  return {
    ...applicaCorrezioni(trovate, correzioni),
    probabili: resto.filter((g) => g.probabile),
    altre: resto.filter((g) => !g.probabile),
  };
}

export function totaleAnnuo(ricorrenti: Ricorrente[]): number {
  return arrotonda(ricorrenti.reduce((s, r) => s + r.costoAnnuo, 0));
}
