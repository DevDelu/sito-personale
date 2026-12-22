import { test } from "node:test";
import assert from "node:assert/strict";
import { costruisciEvento, oraValida, riepilogoEvento, romaInUtc } from "./evento.ts";

const OGGI = "2026-12-22";
const ok = (args: Record<string, unknown>) => {
  const r = costruisciEvento(args, OGGI);
  assert.ok("evento" in r, JSON.stringify(r));
  return r.evento;
};

test("domani alle 15: ora italiana salvata in UTC, un'ora se la fine non è detta", () => {
  const e = ok({ titolo: "Dentista", data: "2026-12-23", ora_inizio: "15:00", luogo: null, ora_fine: null });
  assert.equal(e.data_inizio, "2026-12-23T14:00:00.000Z");
  assert.equal(e.data_fine, "2026-12-23T15:00:00.000Z");
  assert.equal(riepilogoEvento(e), "📅 Evento: Dentista\nmercoledì 23 dicembre 2026, 15:00–16:00");
});

test("ora legale: d'estate lo scarto è di due ore, anche a ridosso del cambio", () => {
  assert.equal(romaInUtc("2027-07-01", "15:00"), "2027-07-01T13:00:00.000Z");
  assert.equal(romaInUtc("2027-03-28", "01:30"), "2027-03-28T00:30:00.000Z");
  assert.equal(romaInUtc("2027-03-28", "03:30"), "2027-03-28T01:30:00.000Z");
});

test("senza ora è tutto il giorno, con la fine compresa come nell'Agenda", () => {
  const e = ok({ titolo: "Ferie", data: "2026-12-28", data_fine: "2026-12-30", categoria: "ferie" });
  assert.equal(e.tutto_il_giorno, true);
  assert.equal(e.data_fine, "2026-12-30T23:59:59.999Z");
  assert.equal(e.categoria, "ferie");
});

test("dalle 22 all'una finisce il giorno dopo", () => {
  assert.equal(ok({ titolo: "Festa", data: "2026-12-31", ora_inizio: "22:00", ora_fine: "01:00" }).data_fine, "2027-01-01T00:00:00.000Z");
});

test("rifiuta dati mancanti o assurdi", () => {
  for (const args of [
    { data: "2026-12-23" },
    { titolo: "X" },
    { titolo: "X", data: "2026-02-30" },
    { titolo: "X", data: "2025-12-23" },
    { titolo: "X", data: "2026-12-23", ora_inizio: "25:00" },
    { titolo: "X", data: "2026-12-23", data_fine: "2026-12-22" },
  ]) assert.ok("errore" in costruisciEvento(args, OGGI), JSON.stringify(args));
});

test("ore dette in modi diversi", () => {
  assert.equal(oraValida("9:05"), "09:05");
  assert.equal(oraValida("15"), "15:00");
  assert.equal(oraValida("18.30"), "18:30");
  assert.equal(oraValida("alle tre"), null);
});
