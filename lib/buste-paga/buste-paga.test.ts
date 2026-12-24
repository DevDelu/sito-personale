import { test } from "node:test";
import assert from "node:assert/strict";
import { controllaBusta, controllaTutte, mesiMancanti } from "./controlli.ts";
import { calcolaKpi, noteAutomatiche, stimaProssima } from "./kpi.ts";
import { BustaNonLetta, leggiBusta, type Elemento } from "./parser.ts";
import type { Busta, Voce } from "./tipi.ts";
import { validaBusta } from "./valida.ts";
import { composizione, differenze, gruppoVoce } from "./voci.ts";

// Repo pubblico: cedolino inventato, con importi e dati personali finti. Mai uno vero.
const e = (pagina: number, x: number, fine: number, y: number, testo: string): Elemento => ({ pagina, x, fine, y, testo });
const IBAN_FINTO = "IT00X0000000000000000000000";

function cedolino(): Elemento[] {
  return [
    e(1, 0.786, 0.846, 0.363, "TIMBRATURE"),
    e(1, 0.054, 0.116, 0.343, "Gennaio"),
    e(1, 0.132, 0.162, 0.343, "2030"),
    e(1, 0.051, 0.069, 0.384, "MA"),
    e(1, 0.082, 0.089, 0.384, "1"),
    e(1, 0.118, 0.144, 0.384, "8,00"),
    e(1, 0.051, 0.069, 0.398, "ME"),
    e(1, 0.082, 0.089, 0.398, "2"),
    e(1, 0.118, 0.144, 0.398, "4,00"),
    e(1, 0.239, 0.255, 0.398, "RL"),
    e(1, 0.277, 0.303, 0.398, "4,00"),
    e(1, 0.051, 0.069, 0.412, "GI"),
    e(1, 0.082, 0.089, 0.412, "3"),
    e(1, 0.239, 0.255, 0.412, "FE"),
    e(1, 0.277, 0.303, 0.412, "8,00"),
    e(1, 0.051, 0.069, 0.426, "VE"),
    e(1, 0.082, 0.089, 0.426, "4"),
    e(1, 0.239, 0.255, 0.426, "MA"),
    e(1, 0.277, 0.303, 0.426, "8,00"),
    e(2, 0.422, 0.499, 0.336, "IMPORTOsBASE"),
    e(2, 0.724, 0.824, 0.135, "Febbraio 2030"),
    e(2, 0.726, 0.794, 0.111, "20-02-2030"),
    e(2, 0.166, 0.298, 0.175, "ROSSI MARIO"),
    e(2, 0.125, 0.179, 0.254, "MINIMO"),
    e(2, 0.18, 0.255, 0.265, "1.000,00000"),
    e(2, 0.882, 0.957, 0.32, "1.000,00000"),
    e(2, 0.043, 0.245, 0.352, "* * Z00010 Anticipo Retribuzione"),
    e(2, 0.472, 0.529, 0.352, "38,46154"),
    e(2, 0.619, 0.698, 0.352, "26,00000 GG"),
    e(2, 0.903, 0.956, 0.352, "1.000,00"),
    e(2, 0.065, 0.251, 0.364, "001040 Buoni pasto elettronici"),
    e(2, 0.627, 0.698, 0.364, "2,00000 GG"),
    e(2, 0.843, 0.848, 0.364, "("),
    e(2, 0.922, 0.956, 0.364, "16,00"),
    e(2, 0.959, 0.964, 0.364, ")"),
    e(2, 0.043, 0.048, 0.376, "*"),
    e(2, 0.065, 0.205, 0.376, "Z00000 Contributo IVS"),
    e(2, 0.477, 0.529, 0.376, "1.000,00"),
    e(2, 0.627, 0.675, 0.376, "5,00000"),
    e(2, 0.679, 0.69, 0.376, "%"),
    e(2, 0.795, 0.829, 0.376, "50,00"),
    e(2, 0.065, 0.188, 0.389, "F02010 IRPEF lorda"),
    e(2, 0.488, 0.529, 0.389, "218,50"),
    e(2, 0.065, 0.225, 0.401, "F02500 Detrazioni lav.dip."),
    e(2, 0.488, 0.529, 0.401, "118,00"),
    e(2, 0.065, 0.208, 0.413, "F03020 Ritenute IRPEF"),
    e(2, 0.788, 0.829, 0.413, "100,50"),
    e(2, 0.065, 0.25, 0.426, "F09110 Addizionale regionale"),
    e(2, 0.354, 0.384, 0.426, "2029"),
    e(2, 0.393, 0.46, 0.426, "PAPEROPOLI"),
    e(2, 0.795, 0.829, 0.426, "10,00"),
    e(2, 0.206, 0.273, 0.845, "Residuo AP"),
    e(2, 0.317, 0.372, 0.845, "Maturato"),
    e(2, 0.425, 0.471, 0.845, "Goduto"),
    e(2, 0.533, 0.57, 0.845, "Saldo"),
    e(2, 0.052, 0.08, 0.857, "Ferie"),
    e(2, 0.317, 0.37, 0.857, "3,33333"),
    e(2, 0.425, 0.471, 0.857, "1,00000"),
    e(2, 0.533, 0.58, 0.857, "2,33333"),
    e(2, 0.922, 0.975, 0.84, "1.000,00"),
    e(2, 0.93, 0.975, 0.855, "160,50"),
    e(2, 0.95, 0.975, 0.869, "0,50"),
    e(2, 0.86, 0.95, 0.89, "840,00 €"),
    e(2, 0.72, 0.95, 0.935, `IBAN ${IBAN_FINTO}`),
    e(2, 0.047, 0.4, 0.935, "Buone feste"),
  ];
}

test("il parser legge voci, totali, ferie e presenze", () => {
  const b = leggiBusta(cedolino());
  assert.equal(b.mese, "2030-02-01");
  assert.equal(b.tipo, "mensile");
  assert.equal(b.emessaIl, "2030-02-20");
  assert.equal(b.netto, 840);
  assert.equal(b.lordo, 1000);
  assert.deepEqual(b.elementi, [{ nome: "MINIMO", importo: 1000 }]);
  assert.deepEqual(b.ferie, { residuo: 0, maturato: 3.33333, goduto: 1, saldo: 2.33333 });
  assert.equal(b.presenze?.giorniLavorati, 2);
  assert.deepEqual(b.presenze?.assenze.map((a) => a.codice), ["RL", "FE", "MA"]);
  assert.equal(b.nota, "Buone feste");
  assert.equal(b.voci.find((v) => v.codice === "001040")?.figurativa, true);
  assert.deepEqual(controllaBusta(b), []);
});

test("nome, IBAN e luogo non escono mai dal parser", () => {
  const testo = JSON.stringify(leggiBusta(cedolino()));
  for (const x of [IBAN_FINTO, "ROSSI", "PAPEROPOLI"]) assert.equal(testo.includes(x), false, x);
});

test("un PDF che non è un cedolino dà un errore chiaro", () => {
  assert.throws(() => leggiBusta([e(1, 0.1, 0.2, 0.1, "Fattura")]), BustaNonLetta);
});

test("la composizione somma esattamente al netto, i valori figurativi restano fuori", () => {
  const b = leggiBusta(cedolino());
  const somma = composizione(b).reduce((s, x) => s + x.importo, 0);
  assert.equal(Math.round(somma * 100) / 100, b.netto);
  assert.equal(gruppoVoce(b.voci.find((v) => v.codice === "001040")!), "fuori");
});

test("ogni conto sbagliato si vede", () => {
  const b = leggiBusta(cedolino());
  assert.match(controllaBusta({ ...b, netto: 900 })[0].titolo, /netto/);
  const voci = b.voci.map((v) => (v.codice === "Z00000" ? { ...v, trattenuta: 60 } : v));
  assert.deepEqual(controllaBusta({ ...b, voci }).map((a) => a.titolo), ["Le trattenute non tornano", "Contributo IVS: importo diverso"]);
  assert.match(controllaBusta({ ...b, ferie: { ...b.ferie!, saldo: 5 } })[0].titolo, /Ferie/);
});

const busta = (mese: string, x: Partial<Busta> = {}): Busta => ({ ...leggiBusta(cedolino()), presenze: null, ferie: null, permessi: null, mese, ...x });
const presenze = (mese: string, ferie: number): Busta["presenze"] => ({
  mese,
  giorniLavorati: 2,
  oreOrdinarie: 16,
  oreStraordinarie: 0,
  assenze: Array.from({ length: ferie }, (_, i) => ({ giorno: i + 1, codice: "FE", ore: 8 })),
});
const ferie = (residuo: number, goduto: number) => ({ residuo, maturato: 10, goduto, saldo: residuo + 10 - goduto });

test("ferie contate in più: attenzione se resta, nota se poi le restituiscono", () => {
  const gen = busta("2030-01-01", { ferie: ferie(5, 1), presenze: presenze("2029-12-01", 1) });
  const feb = busta("2030-02-01", { ferie: ferie(5, 5), presenze: presenze("2030-01-01", 0) });
  assert.deepEqual(controllaTutte([gen, feb]).map((a) => [a.livello, a.mese]), [["attenzione", "2030-02-01"]]);
  // La restituzione può passare anche dal residuo dell'anno prima.
  const mar = busta("2030-03-01", { ferie: ferie(6, 2), presenze: presenze("2030-02-01", 0) });
  assert.deepEqual(controllaTutte([gen, feb, mar]).map((a) => [a.livello, a.mese]), [["nota", "2030-02-01"]]);
});

test("con un mese mancante non si inventano scarti", () => {
  const gen = busta("2030-01-01", { ferie: ferie(5, 1), presenze: presenze("2029-12-01", 1) });
  const mar = busta("2030-03-01", { ferie: ferie(5, 9), presenze: presenze("2030-02-01", 0) });
  assert.deepEqual(controllaTutte([gen, mar]), []);
  assert.deepEqual(mesiMancanti([gen, mar]), ["2030-02-01"]);
});

test("un contributo saltato un mese viene segnalato", () => {
  const senza = busta("2030-02-01");
  const cigs = { ...senza.voci.find((v) => v.codice === "Z00000")!, codice: "Z00087", descrizione: "Contributo CIGS", quantita: 0.3, trattenuta: 3 };
  const con = (mese: string) => busta(mese, { voci: [...senza.voci, cigs], totaleTrattenute: 163.5, netto: 837 });
  const avvisi = controllaTutte([con("2030-01-01"), senza, con("2030-03-01")]);
  assert.deepEqual(avvisi.map((a) => a.titolo), ["Contributo CIGS non trattenuto"]);
});

test("le differenze tra due mesi partono dalla più grande", () => {
  const a = busta("2030-01-01");
  const voci = a.voci.map((v) => (v.codice === "Z00010" ? { ...v, competenza: 1100 } : v.codice === "Z00000" ? { ...v, trattenuta: 55 } : v));
  assert.deepEqual(differenze(a, { ...a, voci }), [
    { gruppo: "stipendio", importo: 100 },
    { gruppo: "contributi", importo: -5 },
  ]);
});

test("la validazione toglie i campi in più e rifiuta i dati personali", () => {
  const b = leggiBusta(cedolino());
  assert.deepEqual(validaBusta({ ...b, iban: IBAN_FINTO }), b);
  assert.equal(validaBusta({ ...b, nota: `Accredito su ${IBAN_FINTO}` }), null);
  assert.equal(validaBusta({ ...b, mese: "2030-02-15" }), null);
  assert.equal(validaBusta({ ...b, netto: Number.NaN }), null);
  assert.equal(validaBusta(null), null);
});

const voce = (codice: string, x: Partial<Voce>): Voce => ({ codice, descrizione: codice, base: null, quantita: null, unita: null, trattenuta: null, competenza: null, figurativa: false, ...x });

test("kpi: RAL su 13 mensilità, quote che fanno 100, totali dell'anno fino alla busta", () => {
  const dic = busta("2029-12-01", { lordo: 900 });
  const gen = busta("2030-01-01", { netto: 800, presenze: presenze("2029-12-01", 0) });
  const feb = busta("2030-02-01");
  const k = calcolaKpi([dic, gen, feb], 1);
  assert.equal(k.ral, 13_000);
  assert.equal(k.ralPrima, 11_700);
  assert.equal(k.nettoAnno, 800);
  assert.equal(k.tasse, 110.5);
  assert.equal(k.addizionali, 10);
  assert.equal(k.contributi, 50);
  assert.equal(k.buoniEuro, 16);
  assert.equal(Math.round(k.quote.reduce((s, q) => s + q.percento, 0)), 100);
  assert.equal(calcolaKpi([dic, gen, feb], 2).mediaMese, 820);
  assert.deepEqual(calcolaKpi([dic, gen, feb], 2).variazione, { importo: 40, rispettoA: gen });
});

test("stima: mese normale, inizio anno e dicembre col conguaglio", () => {
  const voci = [voce("Z00000", { base: 2000, quantita: 5, unita: "%", trattenuta: 100 }), voce("F02000", { base: 1900 }), voce("F02010", { base: 437 }), voce("F02500", { base: 200 }), voce("F03020", { trattenuta: 237 }), voce("F09110", { trattenuta: 30 })];
  const mese = (m: number) => busta(`2030-${String(m).padStart(2, "0")}-01`, { lordo: 2000, voci });
  assert.deepEqual(stimaProssima([mese(4)]), { mese: "2030-05-01", netto: 1633 });
  assert.equal(stimaProssima([mese(1)]), null);
  const undici = Array.from({ length: 11 }, (_, i) => mese(i + 1));
  // Senza tredicesima il conguaglio non si può stimare.
  assert.equal(stimaProssima(undici), null);
  const tredicesima = busta("2030-12-01", { tipo: "tredicesima", voci: [voce("F06000", { base: 1900 }), voce("F06020", { trattenuta: 437 })] });
  // Reddito 24.700: dovuta 5.681 − 2.212,08 − 1.000 = 2.468,92; già pagati 3.044.
  assert.deepEqual(stimaProssima([...undici, tredicesima]), { mese: "2030-12-01", netto: 2475 });
});

test("note automatiche: bonus sulla sua busta, credito welfare fino alla scadenza", () => {
  const gen = busta("2030-01-01", { voci: [voce("000843", { competenza: 100 })], nota: "Ciao" });
  const feb = busta("2030-02-01", { voci: [voce("Z52201", { competenza: 250, figurativa: true })], lordo: null, nota: null });
  assert.deepEqual(noteAutomatiche([gen, feb], 0, [], "2030-03-01").map((n) => n.titolo), ["Nota dell'azienda", "Bonus"]);
  assert.deepEqual(noteAutomatiche([gen, feb], 1, [], "2031-05-31").map((n) => n.titolo), ["Credito welfare"]);
  assert.deepEqual(noteAutomatiche([gen, feb], 1, [], "2031-06-01"), []);
});
