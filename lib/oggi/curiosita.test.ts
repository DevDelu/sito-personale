import test from "node:test";
import assert from "node:assert/strict";
import { curiosita, type DatiCuriosita } from "./curiosita.ts";

const VUOTO: DatiCuriosita = {
  oggi: "2026-12-23",
  istante: Date.parse("2026-12-23T19:10:00+01:00"),
  passi: null,
  obiettivoPassi: 10_000,
  kcal: null,
  ultimoAllenamento: null,
};
const frasi = (d: Partial<DatiCuriosita>) => curiosita({ ...VUOTO, ...d }).map((c) => c.prima + c.valore + c.dopo);

test("senza dati restano solo il sole e il calendario", () => {
  const f = frasi({});
  assert.equal(f.length, 2);
  assert.match(f[0], /^Il sole torna alle 0[78]:\d\d\.$/);
  assert.equal(f[1], "Mancano 8 giorni alla fine del 2026.");
});

test("ogni dato presente ha la sua riga", () => {
  const dati = { passi: 6842, kcal: { mangiate: 1480, target: 2100 }, ultimoAllenamento: "2026-12-20" };
  const f = frasi(dati);
  assert.ok(f.includes("Ti mancano 3.158 passi all'obiettivo di oggi."));
  assert.ok(f.includes("Per oggi ti restano 620 kcal."));
  assert.ok(f.includes("Ultimo allenamento: 3 giorni fa."));
});

test("casi limite: obiettivo superato, allenamento lontano, fine anno, di giorno", () => {
  assert.ok(frasi({ passi: 12_000 }).includes("Passi: obiettivo raggiunto."));
  assert.ok(!frasi({ ultimoAllenamento: "2026-09-26" }).some((x) => x.includes("allenamento")));
  assert.ok(frasi({ oggi: "2026-12-30" }).includes("Manca un giorno alla fine del 2026."));
  assert.ok(frasi({ oggi: "2026-12-31" }).includes("Oggi è l'ultimo giorno del 2026."));
  assert.match(frasi({ istante: Date.parse("2026-12-23T12:00:00+01:00") })[0], /^Oggi il sole tramonta alle 16:\d\d\.$/);
});
