import { test } from "node:test";
import assert from "node:assert/strict";
import { media, oreSonno, unisciGiorni } from "./dati.ts";

test("unisce passi, sonno e battito dello stesso giorno", () => {
  const g = unisciGiorni(
    [{ calendarDate: "2026-12-22", totalSteps: 8123, stepGoal: 9000 }],
    [{ calendarDate: "2026-12-22", sleepTimeSeconds: 26_100, deepSleepSeconds: 5400, remSleepSeconds: 6000 }],
    { data: [{ calendarDate: "2026-12-22", heartRate: { minValue: 45, maxValue: 151, restingValue: 52 } }] }
  );
  assert.deepEqual(g, [
    { data: "2026-12-22", passi: 8123, passi_obiettivo: 9000, sonno_min: 435, sonno_profondo_min: 90, sonno_rem_min: 100, battito_riposo: 52, battito_min: 45, battito_max: 151 },
  ]);
  assert.equal(oreSonno(435), "7h 15m");
});

test("campi mancanti o assurdi restano vuoti, i giorni senza dati non si salvano", () => {
  const g = unisciGiorni([{ calendarDate: "2026-12-21", totalSteps: null }, { calendarDate: "2026-12-22", totalSteps: 10 }], null, [{ calendarDate: "2026-12-22", heartRate: { restingValue: 0 } }]);
  assert.equal(g.length, 1);
  assert.equal(g[0].battito_riposo, null);
  assert.equal(g[0].sonno_min, null);
  assert.deepEqual(unisciGiorni("errore", undefined, {}), []);
  assert.equal(media([null, 10, 20]), 15);
  assert.equal(media([null]), null);
});
