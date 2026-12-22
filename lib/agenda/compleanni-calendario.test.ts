import { test } from "node:test";
import assert from "node:assert/strict";
import { compleanniNelPeriodo, dataCompleanno, unisciCompleanni } from "./compleanni-calendario.ts";
import { corpoCompleanno, idGoogleCompleanno } from "./compleanni-google.ts";
import type { Evento } from "./types.ts";

const c = (nome: string, giorno: number, mese: number, anno: number | null = null) => ({ id: "0a1b2c3d-1111-4222-8333-444455556666", nome, giorno, mese, anno });

test("compleanni nel calendario: uno per anno, anche a cavallo di Capodanno", () => {
  const e = compleanniNelPeriodo([c("Giulia", 8, 1, 1999), c("Marco", 30, 12)], "2026-12-28", "2027-02-01");
  assert.deepEqual(e.map((x) => [x.titolo, x.data_inizio.slice(0, 10)]), [["🎂 Marco", "2026-12-30"], ["🎂 Giulia (28)", "2027-01-08"]]);
  assert.equal(compleanniNelPeriodo([c("Leo", 5, 3, 2027)], "2026-01-01", "2027-01-01").length, 0);
  assert.equal(dataCompleanno(c("A", 29, 2), 2027), "2027-02-28");
  assert.equal(dataCompleanno(c("A", 29, 2), 2028), "2028-02-29");
});

test("il compleanno già presente su Google non si vede due volte", () => {
  const mio = compleanniNelPeriodo([c("Giulia", 8, 1)], "2027-01-01", "2027-02-01");
  const g = (titolo: string, tutto = true) => ({ ...mio[0], id: titolo, titolo, tutto_il_giorno: tutto }) as Evento;
  const uniti = unisciCompleanni([g("Compleanno di Giulia"), g("Cena con Giulia"), g("Compleanno di Marco")], mio);
  assert.deepEqual(uniti.map((e) => e.titolo), ["Cena con Giulia", "Compleanno di Marco", "🎂 Giulia"]);
});

test("evento annuale per Google: id stabile e valido, riconoscibile al ritorno", () => {
  const x = c("Giulia", 8, 1, 1999);
  assert.match(idGoogleCompleanno(x.id), /^[a-v0-9]{5,1024}$/);
  const corpo = corpoCompleanno(x, 2026);
  assert.deepEqual(corpo.start, { date: "2026-01-08" });
  assert.deepEqual(corpo.end, { date: "2026-01-09" });
  assert.deepEqual(corpo.recurrence, ["RRULE:FREQ=YEARLY"]);
  assert.equal(corpo.extendedProperties.private.radarCompleanno, x.id);
  // 29 febbraio: l'ultimo giorno di febbraio, ogni anno.
  assert.deepEqual(corpoCompleanno(c("A", 29, 2), 2026).recurrence, ["RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1"]);
});
