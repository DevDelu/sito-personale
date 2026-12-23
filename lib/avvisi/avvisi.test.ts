import { test } from "node:test";
import assert from "node:assert/strict";
import { leggiRiga, leggiRighe, messaggioCompleanni, prossimo } from "./compleanni.ts";
import {
  giornoPesata, messaggioApertura, messaggioDiario, messaggioEvento, messaggioInsolite, messaggioPrezzi, movimentiForti, speseInsolite,
} from "./messaggi.ts";

const OGGI = "2026-12-22";
const c = (nome: string, giorno: number, mese: number, anno: number | null = null) => ({ nome, giorno, mese, anno });

test("legge i compleanni scritti in modi diversi", () => {
  const casi: [string, object][] = [
    ["Giulia 8 gennaio", c("Giulia", 8, 1)],
    ["Marco Rossi 21/02/1998", c("Marco Rossi", 21, 2, 1998)],
    ["Zia Carla, 3 giu 1968", c("Zia Carla", 3, 6, 1968)],
    ["Fra - 1.12", c("Fra", 1, 12)],
    ["Anna: 29 febbraio", c("Anna", 29, 2)],
  ];
  for (const [riga, atteso] of casi) assert.deepEqual(leggiRiga(riga, OGGI), { ok: true, valore: atteso }, riga);
});

test("rifiuta righe senza data o con date impossibili", () => {
  for (const r of ["Giulia", "8 gennaio", "Giulia 31 febbraio", "Giulia 29/02/1999", "Giulia 5/13", "Giulia 5 maggio 2090", "Giulia 5 ma"]) {
    assert.equal(leggiRiga(r, OGGI).ok, false, r);
  }
  assert.equal(leggiRighe("Giulia 8 gennaio\n\n  Marco 2/3 \n", OGGI).length, 2);
});

test("prossimo compleanno: anno dopo, oggi, 29 febbraio", () => {
  assert.deepEqual(prossimo(c("G", 8, 1, 1999), OGGI), { data: "2027-01-08", mancano: 17, compie: 28 });
  assert.deepEqual(prossimo(c("G", 22, 12), OGGI), { data: OGGI, mancano: 0, compie: null });
  assert.equal(prossimo(c("A", 29, 2), OGGI).data, "2027-02-28");
  assert.equal(prossimo(c("A", 29, 2), "2028-01-01").data, "2028-02-29");
});


test("eventi: quanto manca, ora di Roma, luogo", () => {
  const e = { titolo: "Riunione", luogo: "online", data_inizio: "2026-12-22T09:00:00Z" };
  assert.deepEqual(messaggioEvento(e, new Date("2026-12-22T08:32:00Z")), { title: "Tra 28 minuti: Riunione", body: "Alle 10:00, online." });
  assert.equal(messaggioEvento(e, new Date("2026-12-22T08:02:00Z"))?.title, "Tra un'ora: Riunione");
  assert.equal(messaggioEvento({ ...e, luogo: null }, new Date("2026-12-21T09:03:00Z"))?.title, "Domani: Riunione");
  assert.equal(messaggioEvento(e, new Date("2026-12-22T09:01:00Z")), null);
});

test("pesata: 1, 3 e 7 del mese", () => {
  assert.deepEqual(["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-07", "2027-01-17"].map(giornoPesata), [true, false, true, true, false]);
});

test("prezzi: solo oltre la soglia, dal più forte", () => {
  const tutti = [{ id: "1", nome: "ETF", percentuale: 1 }, { id: "2", nome: "NVIDIA", percentuale: -6.24 }, { id: "3", nome: "Bitcoin", percentuale: 8 }];
  assert.deepEqual(movimentiForti(tutti, 5).map((m) => m.nome), ["Bitcoin", "NVIDIA"]);
  assert.equal(messaggioPrezzi(movimentiForti(tutti, 7))?.title, "Bitcoin +8,0% oggi");
  assert.equal(messaggioPrezzi(movimentiForti(tutti, 5))?.body, "Bitcoin +8,0%, NVIDIA −6,2%.");
  assert.equal(messaggioPrezzi([]), null);
});


test("spese insolite: solo negozi noti, doppio del solito e recenti", () => {
  const storico = [10, 12, 14].map((importo) => ({ titolo: "Trattoria", importo, data: "2026-11-01" }));
  const n = (t: string) => t.toLowerCase();
  const s = (titolo: string, importo: number, data = "2026-12-20") => ({ titolo, importo, data });
  const trovate = speseInsolite([s("TRATTORIA", 78.5), s("Trattoria", 24), s("Nuovo", 500), s("Trattoria", 90, "2026-01-01")], storico, n, "2026-12-01");
  assert.deepEqual(trovate, [{ titolo: "TRATTORIA", importo: 78.5, solito: 12 }]);
  assert.match(messaggioInsolite(trovate)?.body ?? "", /di solito 12,00/);
  assert.equal(messaggioInsolite([]), null);
});

test("compleanni: un mese prima, due settimane prima e il giorno stesso", () => {
  const lista = [c("Giulia", 5, 1, 1999), c("Marco", 22, 12), c("Fra", 22, 12), c("Anna", 22, 1)];
  assert.deepEqual(messaggioCompleanni(lista, OGGI, "oggi"), { title: "🎂 Oggi 2 compleanni", body: "Fra e Marco. Manda gli auguri!" });
  assert.deepEqual(messaggioCompleanni(lista, OGGI, "due-settimane"), {
    title: "🎁 Regalo per Giulia",
    body: "Mancano due settimane, è il 5 gennaio. È il momento di prenderlo.",
  });
  assert.equal(messaggioCompleanni(lista, OGGI, "mese")?.title, "🎂 Tra un mese: Anna");
  assert.equal(messaggioCompleanni([], OGGI, "oggi"), null);
  // Il 31 marzo, visto da febbraio, si annuncia l'ultimo del mese: una volta sola.
  const leo = [c("Leo", 31, 3)];
  const giorni = ["2027-02-27", "2027-02-28", "2027-03-01"].map((g) => messaggioCompleanni(leo, g, "mese") !== null);
  assert.deepEqual(giorni, [false, true, false]);
});

test("apertura della borsa: portafoglio e i tre titoli più mossi", () => {
  const m = [["ETF", 0.2], ["NVIDIA", -3.14], ["Bitcoin", 1.5], ["Oro", 0.1]].map(([nome, p], i) => ({ id: String(i), nome: String(nome), percentuale: Number(p) }));
  assert.equal(messaggioApertura(m, { importo: -20, percentuale: -0.8 }).body, "Portafoglio −0,8%. NVIDIA −3,1%, Bitcoin +1,5%, ETF +0,2%.");
  assert.match(messaggioApertura([], null).body, /non sono ancora arrivati/);
});

test("diario delle 23: riassunto solo con i dati che ci sono", () => {
  assert.equal(messaggioDiario({ eventi: 2, uscite: 12.5, kcal: 1850.4 }).body, "Oggi: 2 impegni, 12,50\u00a0€ spesi, 1850 kcal. Tocca e scrivi due righe nel diario.");
  assert.equal(messaggioDiario({ eventi: 0, uscite: 0, kcal: 0 }).body, "Oggi: zero spese registrate. Tocca e scrivi due righe nel diario.");
  assert.equal(messaggioDiario({ eventi: null, uscite: null, kcal: null }).body, "Tocca e scrivi due righe nel diario.");
});
