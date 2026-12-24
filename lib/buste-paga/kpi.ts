import { nomeMese, ordina, type Avviso } from "./controlli.ts";
import type { Busta, Rateo } from "./tipi.ts";
import { composizione, type Gruppo } from "./voci.ts";

// I numeri delle card di /altro/buste-paga. Puro e testato: la pagina li disegna e basta.

export const MENSILITA = 13;
// Fringe benefit senza tasse per chi non ha figli a carico (legge di bilancio 2025, fino al 2027).
export const SOGLIA_WELFARE = 1000;

export type Kpi = {
  netto: number;
  variazione: { importo: number; rispettoA: Busta } | null;
  quote: { nome: "In banca" | "Tasse" | "Contributi"; percento: number }[];
  ral: number | null;
  ralPrima: number | null;
  tasse: number;
  addizionali: number;
  contributi: number;
  nettoAnno: number;
  mediaMese: number | null;
  ferie: Rateo | null;
  permessi: Rateo | null;
  giorniLavorati: number | null;
  oreStraordinarie: number;
  malattiaAnno: number;
  tfr: number | null;
  buoniEuro: number;
  buoniNumero: number;
  welfare: number;
};

const cent = (n: number) => Math.round(n * 100) / 100;
const gruppo = (b: Busta, g: Gruppo) => composizione(b).find((x) => x.gruppo === g)?.importo ?? 0;
const voce = (b: Busta, codice: string) => b.voci.find((v) => v.codice === codice);
const competenza = (b: Busta, codice: string) => voce(b, codice)?.competenza ?? 0;

export const ral = (b: Busta) => (b.lordo === null ? null : cent(b.lordo * MENSILITA));
export const tasse = (b: Busta) => cent(-gruppo(b, "irpef") - gruppo(b, "addizionali"));
export const contributi = (b: Busta) => cent(-gruppo(b, "contributi"));
export const buoni = (b: Busta) => competenza(b, "001040");
export const giorniMalattia = (b: Busta) => (b.presenze?.assenze ?? []).filter((a) => a.codice === "MA" || a.codice === "MO").length;
export const tfr = (b: Busta) => (b.tfr ? cent(b.tfr.fondo + b.tfr.rivalutazione - b.tfr.imposta + b.tfr.quotaAnno) : null);
// Credito welfare e bollette rimborsate consumano la stessa soglia.
const welfare = (b: Busta) => competenza(b, "Z52201") + competenza(b, "004013");

// `buste` in ordine di tempo (ordina()), `i` la busta mostrata: gli anni contano fin lì.
export function calcolaKpi(buste: Busta[], i: number): Kpi {
  const b = buste[i];
  const fino = buste.slice(0, i + 1);
  const anno = fino.filter((x) => x.mese.slice(0, 4) === b.mese.slice(0, 4));
  const mensili = anno.filter((x) => x.tipo === "mensile");
  const somma = (fn: (x: Busta) => number) => cent(anno.reduce((s, x) => s + fn(x), 0));
  const precedente = buste.slice(0, i).findLast((x) => x.tipo === b.tipo);
  const t = tasse(b);
  const c = contributi(b);
  const totale = b.netto + Math.max(0, t) + c;
  const mia = ral(b);
  const ralPrima = buste.slice(0, i).findLast((x) => x.lordo !== null && x.lordo !== b.lordo);
  return {
    netto: b.netto,
    variazione: precedente ? { importo: cent(b.netto - precedente.netto), rispettoA: precedente } : null,
    quote: [
      { nome: "In banca", percento: (b.netto / totale) * 100 },
      { nome: "Tasse", percento: (Math.max(0, t) / totale) * 100 },
      { nome: "Contributi", percento: (c / totale) * 100 },
    ],
    ral: mia,
    ralPrima: mia !== null && ralPrima ? ral(ralPrima) : null,
    tasse: t,
    addizionali: cent(-gruppo(b, "addizionali")),
    contributi: c,
    nettoAnno: somma((x) => x.netto),
    mediaMese: mensili.length ? cent(mensili.reduce((s, x) => s + x.netto, 0) / mensili.length) : null,
    ferie: b.ferie,
    permessi: b.permessi,
    giorniLavorati: b.presenze?.giorniLavorati ?? null,
    oreStraordinarie: b.presenze?.oreStraordinarie ?? 0,
    malattiaAnno: somma(giorniMalattia),
    // La tredicesima non riporta il TFR: vale l'ultimo scritto.
    tfr: fino.map(tfr).findLast((x) => x !== null) ?? null,
    buoniEuro: somma(buoni),
    buoniNumero: somma((x) => voce(x, "001040")?.quantita ?? 0),
    welfare: somma(welfare),
  };
}

function meseDopo(mese: string): string {
  const [a, m] = mese.split("-").map(Number);
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, "0")}-01`;
}

// Stima del prossimo netto senza extra. null quando non si può dire: a gennaio e febbraio
// ripartono le addizionali, con importi che si sanno solo dalla busta.
export function stimaProssima(buste: Busta[]): { mese: string; netto: number } | null {
  const ordinate = ordina(buste);
  const ultima = ordinate.findLast((b) => b.tipo === "mensile");
  if (!ultima?.lordo) return null;
  const mese = meseDopo(ultima.mese);
  const numeroMese = Number(mese.slice(5, 7));
  if (numeroMese < 3) return null;
  const aliquota = ultima.voci.filter((v) => v.unita === "%").reduce((s, v) => s + (v.quantita ?? 0), 0) / 100;
  const rinnovi = voce(ultima, "F03320")?.base ?? 0;
  const imponibile = ultima.lordo * (1 - aliquota) - rinnovi;
  const sostitutiva = rinnovi * 0.05;

  if (numeroMese < 12) {
    const base = voce(ultima, "F02000")?.base ?? 0;
    const lorda = voce(ultima, "F02010")?.base ?? 0;
    if (!base) return null;
    const sconti = (voce(ultima, "F02500")?.base ?? 0) + (voce(ultima, "F02801")?.base ?? 0);
    const irpef = Math.max(0, (imponibile * lorda) / base - sconti);
    return { mese, netto: Math.round(ultima.lordo * (1 - aliquota) - irpef - sostitutiva + gruppo(ultima, "addizionali")) };
  }

  // Dicembre: conguaglio su tutto l'anno, con le regole IRPEF 2026 per chi sta tra 20 e
  // 28 mila euro. Fuori da lì, o con un mese mancante, niente stima.
  const anno = ordinate.filter((b) => b.mese.slice(0, 4) === mese.slice(0, 4));
  if (anno.filter((b) => b.tipo === "mensile").length !== 11 || !anno.some((b) => b.tipo === "tredicesima")) return null;
  const valore = (b: Busta, codice: string) => voce(b, codice)?.base ?? 0;
  const trattenuta = (b: Busta, codice: string) => voce(b, codice)?.trattenuta ?? 0;
  const reddito = imponibile + anno.reduce((s, b) => s + valore(b, "F02000") + valore(b, "F06000"), 0);
  if (reddito <= 20_000 || reddito > 28_000) return null;
  const pagata = anno.reduce((s, b) => s + trattenuta(b, "F03020") + trattenuta(b, "F06020"), 0);
  const dovuta = reddito * 0.23 - (1910 + (1190 * (28_000 - reddito)) / 13_000) - 1000;
  return { mese, netto: Math.round(ultima.lordo * (1 - aliquota) - sostitutiva - (dovuta - pagata)) };
}

export type NotaAutomatica = { titolo: string; testo: string };

const euro = (n: number) => `${n.toLocaleString("it-IT", { maximumFractionDigits: 2, useGrouping: "always" })} €`;

// Le note che Radar scrive da solo su una busta. `oggi` in AAAA-MM-GG.
export function noteAutomatiche(buste: Busta[], i: number, avvisi: Avviso[], oggi: string): NotaAutomatica[] {
  const b = buste[i];
  const out: NotaAutomatica[] = avvisi.filter((a) => a.mese === b.mese && a.tipo === b.tipo).map(({ titolo, testo }) => ({ titolo, testo }));
  if (b.nota) out.push({ titolo: "Nota dell'azienda", testo: b.nota });
  const bonus = competenza(b, "000843");
  if (bonus) out.push({ titolo: "Bonus", testo: `${euro(bonus)} lordi, prima di tasse e contributi.` });
  const bollette = competenza(b, "004013");
  if (bollette) out.push({ titolo: "Rimborso bollette", testo: `${euro(bollette)} senza tasse, compresi nel netto.` });

  // Dall'ultima busta mensile in poi: cosa aspettarsi.
  if (i < buste.findLastIndex((x) => x.tipo === "mensile")) return out;
  const stima = stimaProssima(buste);
  if (stima) out.push({ titolo: `Prossima busta: ${nomeMese(stima.mese).split(" ")[0]}`, testo: `Stima di circa ${euro(stima.netto)} netti, se non ci sono extra.` });
  const credito = buste.slice(0, i + 1).findLast((x) => competenza(x, "Z52201") > 0);
  if (credito) {
    // Il contratto metalmeccanici lo lascia usare fino al 31 maggio dell'anno dopo.
    const scadenza = `${Number(credito.mese.slice(0, 4)) + 1}-05-31`;
    if (oggi <= scadenza) out.push({ titolo: "Credito welfare", testo: `${euro(competenza(credito, "Z52201"))} da usare entro il 31 maggio ${scadenza.slice(0, 4)}, se non l'hai già fatto.` });
  }
  return out;
}
