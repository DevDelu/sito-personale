import type { Assenza, Busta, Presenze, Rateo, TipoBusta, Voce } from "./tipi.ts";

// Lettura del cedolino Zucchetti dalla posizione dei testi. Pura: riceve i testi con le
// coordinate (frazioni della pagina, y dall'alto) e non sa da dove arrivano.

export type Elemento = { pagina: number; x: number; fine: number; y: number; testo: string };

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const NUMERO = /^-?\d{1,3}(?:\.\d{3})*,\d+$/;
const PERIODO = /^([A-Za-z]+) (20\d\d)( AGG\.?)?$/;
const VOCE = /^(?:\* ?)*((?:Z[A-Z0-9]\d{4})|(?:F\d{5})|(?:\d{6})) (.+)$/;
const PERSONALE = /\b[A-Z]{2}\d{2}[A-Z]\d{10}[0-9A-Z]{12}\b|\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/i;
const TOLLERANZA_RIGA = 0.004;

export function numero(testo: string): number {
  return Number(testo.replace(/\./g, "").replace(",", "."));
}

function meseIso(nome: string, anno: string): string | null {
  const i = MESI.indexOf(nome.toLowerCase());
  return i < 0 ? null : `${anno}-${String(i + 1).padStart(2, "0")}-01`;
}

function righe(elementi: Elemento[]): Elemento[][] {
  const ordinati = [...elementi].sort((a, b) => a.y - b.y || a.x - b.x);
  const out: Elemento[][] = [];
  for (const e of ordinati) {
    const ultima = out.at(-1);
    if (ultima && Math.abs(ultima[0].y - e.y) < TOLLERANZA_RIGA) ultima.push(e);
    else out.push([e]);
  }
  for (const r of out) r.sort((a, b) => a.x - b.x);
  return out;
}

const fra = (e: Elemento, da: number, a: number) => e.y >= da && e.y <= a;

function leggiVoce(riga: Elemento[]): Voce | null {
  const m = VOCE.exec(riga[0].testo) ?? VOCE.exec(riga.slice(0, 2).map((e) => e.testo).join(" "));
  if (!m) return null;
  const v: Voce = { codice: m[1], descrizione: m[2], base: null, quantita: null, unita: null, trattenuta: null, competenza: null, figurativa: false };
  const usati = VOCE.test(riga[0].testo) ? 1 : 2;
  for (const e of riga.slice(usati)) {
    const t = e.testo.trim();
    if (t === "(" || t === ")") {
      v.figurativa = true;
    } else if (NUMERO.test(t)) {
      const n = numero(t);
      if (e.fine < 0.56) v.base = n;
      else if (e.fine < 0.72) v.quantita = n;
      else if (e.fine < 0.86) v.trattenuta = n;
      else v.competenza = n;
    } else if (e.x < 0.39) {
      // Più a destra c'è il nome di Regione e Comune: non serve, non si tiene.
      v.descrizione += ` ${t}`;
    } else if (e.x > 0.56 && e.x < 0.72) {
      const q = /^(-?[\d.]+,\d+) ?(\S+)$/.exec(t);
      if (q) {
        v.quantita = numero(q[1]);
        v.unita = q[2];
      } else v.unita = t;
    }
  }
  v.descrizione = v.descrizione.replace(/\s+/g, " ").trim();
  return v;
}

// Valori sotto (o accanto a) un'intestazione: ognuno va alla colonna più vicina.
function perColonna(valori: Elemento[], colonne: { nome: string; x: number }[], lato: "x" | "fine"): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of valori) {
    const c = colonne.reduce((a, b) => (Math.abs(b.x - v[lato]) < Math.abs(a.x - v[lato]) ? b : a));
    out[c.nome] = numero(v.testo);
  }
  return out;
}

function leggiRateo(pagina: Elemento[], nome: string): Rateo | null {
  const zona = pagina.filter((e) => fra(e, 0.8, 0.9) && e.x < 0.68);
  const intestazioni = ["Residuo AP", "Maturato", "Goduto", "Saldo"].map((n) => ({ nome: n, x: zona.find((e) => e.testo === n)?.x ?? NaN }));
  const etichetta = zona.find((e) => e.testo.startsWith(nome));
  if (!etichetta || intestazioni.some((c) => Number.isNaN(c.x))) return null;
  const valori = zona.filter((e) => Math.abs(e.y - etichetta.y) < TOLLERANZA_RIGA && NUMERO.test(e.testo));
  const c = perColonna(valori, intestazioni, "x");
  return { residuo: c["Residuo AP"] ?? 0, maturato: c.Maturato ?? 0, goduto: c.Goduto ?? 0, saldo: c.Saldo ?? 0 };
}

function leggiTfr(pagina: Elemento[]): Busta["tfr"] {
  const zona = pagina.filter((e) => fra(e, 0.795, 0.83));
  const colonne = ["F.do 31/12", "Rivalutaz.", "Imp.rival.", "Quota anno"].map((n) => ({ nome: n, x: zona.find((e) => e.testo === n)?.fine ?? NaN }));
  const valori = zona.filter((e) => NUMERO.test(e.testo));
  if (!valori.length || colonne.some((c) => Number.isNaN(c.x))) return null;
  const c = perColonna(valori, colonne, "fine");
  return { fondo: c["F.do 31/12"] ?? 0, rivalutazione: c["Rivalutaz."] ?? 0, imposta: c["Imp.rival."] ?? 0, quotaAnno: c["Quota anno"] ?? 0 };
}

function leggiPresenze(pagina: Elemento[]): Presenze | null {
  const nome = pagina.find((e) => fra(e, 0.335, 0.35) && MESI.includes(e.testo.toLowerCase()));
  const anno = pagina.find((e) => fra(e, 0.335, 0.35) && /^20\d\d$/.test(e.testo));
  const mese = nome && anno ? meseIso(nome.testo, anno.testo) : null;
  if (!mese) return null;
  const p: Presenze = { mese, giorniLavorati: 0, oreOrdinarie: 0, oreStraordinarie: 0, assenze: [] };
  for (const riga of righe(pagina.filter((e) => fra(e, 0.378, 0.86)))) {
    // A volte "LU 3" è un testo solo, a volte due.
    const testa = /^(?:LU|MA|ME|GI|VE|SA|DO) ?(\d{1,2})?$/.exec(riga[0].testo.trim());
    if (!testa || riga[0].x > 0.08) continue;
    const giorno = Number(testa[1] ?? riga[1]?.testo);
    if (!(giorno >= 1 && giorno <= 31)) continue;
    let ultima: Assenza | null = null;
    for (const e of riga.slice(testa[1] ? 1 : 2)) {
      const t = e.testo.trim();
      if (NUMERO.test(t)) {
        const ore = numero(t);
        if (e.fine < 0.16) {
          p.oreOrdinarie += ore;
          p.giorniLavorati += 1;
        } else if (e.fine < 0.225) p.oreStraordinarie += ore;
        else if (ultima) ultima.ore = ore;
      } else if (/^[A-Z]{2}$/.test(t)) {
        ultima = { giorno, codice: t, ore: 0 };
        // ST è lo straordinario (già contato), AH i giorni fuori dal rapporto di lavoro.
        if (t !== "ST" && t !== "AH") p.assenze.push(ultima);
      }
    }
  }
  return p;
}

export class BustaNonLetta extends Error {}

export function leggiBusta(elementi: Elemento[]): Busta {
  const pagine = new Map<number, Elemento[]>();
  for (const e of elementi) pagine.set(e.pagina, [...(pagine.get(e.pagina) ?? []), e]);
  const cedolini = [...pagine.values()].filter((p) => p.some((e) => /^IMPORTO.?BASE$/.test(e.testo)));
  const presenze = [...pagine.values()].find((p) => p.some((e) => e.testo === "TIMBRATURE"));
  if (!cedolini.length) throw new BustaNonLetta("Non è un cedolino Zucchetti, o il PDF è una scansione.");

  const periodo = cedolini[0].filter((e) => fra(e, 0.12, 0.145)).map((e) => PERIODO.exec(e.testo.trim())).find(Boolean);
  const mese = periodo && meseIso(periodo[1], periodo[2]);
  if (!mese) throw new BustaNonLetta("Mese della busta non trovato.");

  // Un cedolino lungo continua sulla pagina dopo: le voci si sommano, i totali stanno nell'ultima.
  const voci = cedolini.flatMap((p) => righe(p.filter((e) => fra(e, 0.345, 0.725) && e.x > 0.04)).map(leggiVoce)).filter((v) => v !== null);
  const ultima = cedolini.at(-1)!;
  const totali = ultima.filter((e) => fra(e, 0.83, 0.876) && e.x > 0.8 && NUMERO.test(e.testo)).sort((a, b) => a.y - b.y).map((e) => numero(e.testo));
  const netto = ultima.map((e) => /^([\d.]+,\d{2}) ?€$/.exec(e.testo.trim())).find(Boolean);
  if (!voci.length || totali.length < 2 || !netto) throw new BustaNonLetta("Voci o totali non trovati.");

  const prima = cedolini[0];
  const nomi = prima.filter((e) => fra(e, 0.246, 0.26) && e.x > 0.11 && e.x < 0.95).sort((a, b) => a.x - b.x);
  const importi = prima.filter((e) => fra(e, 0.26, 0.272) && NUMERO.test(e.testo)).sort((a, b) => a.x - b.x);
  const lordo = prima.find((e) => fra(e, 0.313, 0.327) && e.x > 0.8 && NUMERO.test(e.testo));
  const data = prima.map((e) => (fra(e, 0.1, 0.12) ? /^(\d{2})-(\d{2})-(20\d{2})$/.exec(e.testo) : null)).find(Boolean);
  const nota = righe(ultima.filter((e) => fra(e, 0.908, 0.96) && e.x < 0.55 && e.fine < 0.7)).map((r) => r.map((e) => e.testo).join(" ")).join(" ").trim();

  const tipo: TipoBusta = !periodo[3] ? "mensile" : voci.some((v) => v.codice === "Z50000") ? "tredicesima" : "aggiuntiva";
  return {
    mese,
    tipo,
    emessaIl: data ? `${data[3]}-${data[2]}-${data[1]}` : null,
    netto: numero(netto[1]),
    lordo: lordo ? numero(lordo.testo) : null,
    elementi: nomi.length === importi.length ? nomi.map((n, i) => ({ nome: n.testo, importo: numero(importi[i].testo) })) : [],
    totaleCompetenze: totali[0],
    totaleTrattenute: totali[1],
    arrotondamento: totali[2] ?? 0,
    voci,
    ferie: leggiRateo(ultima, "Ferie"),
    permessi: leggiRateo(ultima, "Perm"),
    tfr: leggiTfr(ultima),
    presenze: presenze ? leggiPresenze(presenze) : null,
    nota: nota && !PERSONALE.test(nota) ? nota.slice(0, 300) : null,
  };
}
