import { test } from "node:test";
import assert from "node:assert/strict";
import { impegnoDiOggi, numeriMese, serieSettimane, settimana } from "./panoramica.ts";

const s = (data: string, durata_min: number | null = 60, sensazione: number | null = null) => ({ data, durata_min, sensazione });
const impegni = [
  { giorno_settimana: 0, titolo: "Boxe", orario: "18:30", attivo: true },
  { giorno_settimana: 2, titolo: "Nuoto", orario: "07:00", attivo: true },
  { giorno_settimana: 2, titolo: "Spento", orario: "06:00", attivo: false },
];

test("settimana da lunedì con fatti, programmati e oggi", () => {
  const w = settimana("2026-12-23", [s("2026-12-21"), s("2026-12-15")], impegni);
  assert.equal(w[0].data, "2026-12-21");
  assert.deepEqual(w.map((x) => x.lettera).join(""), "LMMGVSD");
  assert.ok(w[0].fatto && w[0].programmato);
  assert.ok(w[2].oggi && w[2].programmato && !w[2].fatto);
  assert.ok(w[3].futuro);
});

test("serie di settimane attive", () => {
  assert.equal(serieSettimane([s("2026-12-21"), s("2026-12-16"), s("2026-12-08")], "2026-12-23"), 3);
  assert.equal(serieSettimane([s("2026-12-16"), s("2026-12-08")], "2026-12-23"), 2); // questa settimana ancora vuota
  assert.equal(serieSettimane([s("2026-12-01")], "2026-12-23"), 0);
});

test("numeri del mese e impegno di oggi", () => {
  assert.deepEqual(numeriMese([s("2026-12-01", 50, 4), s("2026-12-10", null, 5), s("2026-11-30", 90, 1)], "2026-12-23"), {
    sessioni: 2,
    minuti: 50,
    sensazioneMedia: 4.5,
  });
  assert.equal(impegnoDiOggi("2026-12-23", impegni)?.titolo, "Nuoto");
  assert.equal(impegnoDiOggi("2026-12-24", impegni), null);
});
