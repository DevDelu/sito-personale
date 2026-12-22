import { test } from "node:test";
import assert from "node:assert/strict";
import { consigliSettimana, emailSettimana, type DatiSettimana } from "./settimana.ts";

export const ESEMPIO: DatiSettimana = {
  da: "2026-12-21",
  a: "2026-12-27",
  spese: {
    totale: 312.4, entrate: 50, mediaSettimane: 240,
    categorie: [{ nome: "Ristoranti", settimana: 120, media: 60 }, { nome: "Benzina", settimana: 50, media: 48 }, { nome: "Regali & <b>", settimana: 90, media: 0 }],
    piuAlta: { titolo: "Trattoria", importo: 64, data: "2026-12-23" }, giorniDalCaricamento: 1,
    budget: { residuo: 90, perGiorno: 22, scarto: 40 },
  },
  investimenti: { valore: 5120, mercato: -84, mercatoPct: -1.6, versato: 200, migliore: { nome: "Bitcoin", pct: 3.2 }, peggiore: { nome: "NVIDIA", pct: -5.1 } },
  allenamenti: { sessioni: [], mediaSettimane: 1 },
  alimentazione: { giorniSegnati: 5, kcalMedia: 2480, proteineMedia: 121, target: 2100, peso: { kg: 74.2, differenza: -0.4 } },
  agenda: { passati: 4, prossimi: [{ titolo: "Dentista", quando: "mar 29, 15:00" }], compleanni: [{ nome: "Giulia", mancano: 12, data: "2027-01-08" }] },
};

test("recap: prima le cose a cui stare attento, al massimo cinque", () => {
  const c = consigliSettimana(ESEMPIO);
  assert.equal(c.length, 5);
  assert.match(c[0].testo, /speso troppo in Ristoranti: 120\s€, di solito 60\s€/);
  assert.match(c[1].testo, /più veloce del budget/);
  assert.match(c[2].testo, /Nessun allenamento/);
  assert.match(c[3].testo, /380 kcal al giorno sopra/);
  assert.deepEqual([c[4].tono, c[4].testo], ["idea", "Pensa al regalo per Giulia: il compleanno è tra 12 giorni."]);
});

test("recap: se gli estratti sono vecchi non fa i complimenti per aver speso poco", () => {
  const spese = { ...ESEMPIO.spese!, totale: 10, categorie: [], budget: null, giorniDalCaricamento: 9 };
  const c = consigliSettimana({ ...ESEMPIO, spese, allenamenti: null, alimentazione: null, agenda: null });
  assert.equal(c.length, 1);
  assert.match(c[0].testo, /9 giorni fa/);
});

test("recap: email nera, testo scappato, sezioni che mancano dichiarate", () => {
  const m = emailSettimana({ ...ESEMPIO, investimenti: null }, "https://esempio.it");
  assert.equal(m.subject, "La tua settimana, 21 dicembre – 27 dicembre");
  assert.match(m.html, /Regali &amp; &lt;b&gt;/);
  assert.match(m.html, /Dati non disponibili/);
  for (const [cella] of m.html.matchAll(/<(?:table|td)\b[^>]*>/g)) assert.match(cella, /bgcolor="#(000000|141414)"/, cella);
  assert.match(m.text, /AGENDA: COSA ARRIVA[\s\S]*Dentista: mar 29, 15:00/);
});
