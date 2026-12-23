import { test } from "node:test";
import assert from "node:assert/strict";
import { istanteRoma, leggiEvento, riepilogoEvento } from "./evento.ts";

const OGGI = "2026-12-23";

test("ora italiana → UTC, inverno, estate e giorno del cambio dell'ora", () => {
  assert.equal(istanteRoma("2026-12-24", "15:30"), "2026-12-24T14:30:00.000Z");
  assert.equal(istanteRoma("2027-07-01", "9:00"), "2027-07-01T07:00:00.000Z");
  assert.equal(istanteRoma("2027-03-28", "10:00"), "2027-03-28T08:00:00.000Z");
  assert.equal(istanteRoma("2027-10-31", "10:00"), "2027-10-31T09:00:00.000Z");
});

test("senza fine dura un'ora; dopo mezzanotte finisce il giorno dopo; senza ora è tutto il giorno", () => {
  const e = leggiEvento({ data: "2026-12-24", ora_inizio: "15:00", ora_fine: null }, OGGI);
  assert.ok(!("errore" in e));
  assert.equal(e.fine, "2026-12-24T15:00:00.000Z");
  const notte = leggiEvento({ data: "2026-12-31", ora_inizio: "22:00", ora_fine: "01:00" }, OGGI);
  assert.ok(!("errore" in notte));
  assert.equal(notte.fine, "2027-01-01T00:00:00.000Z");
  const giorno = leggiEvento({ data: "2026-12-26", data_fine: "2026-12-28", luogo: " Prato Nevoso " }, OGGI);
  assert.deepEqual(giorno, { inizio: "2026-12-26T00:00:00.000Z", fine: "2026-12-28T23:59:59.999Z", tutto_il_giorno: true, luogo: "Prato Nevoso" });
});

test("date mancanti, passate o impossibili vengono rifiutate", () => {
  for (const a of [{}, { data: "2026-12-22" }, { data: "2027-02-30" }, { data: "2026-12-24", ora_inizio: "25:00" }, { data: "2026-12-24", data_fine: "2026-12-23" }]) {
    assert.ok("errore" in leggiEvento(a, OGGI), JSON.stringify(a));
  }
});

test("riepilogo della card", () => {
  const e = leggiEvento({ data: "2026-12-24", ora_inizio: "15:00", luogo: "Torino" }, OGGI);
  assert.ok(!("errore" in e));
  assert.equal(riepilogoEvento("Dentista", e), "📅 Evento: Dentista\n🕑 giovedì 24 dicembre, 15:00–16:00\n📍 Torino");
});
