import { test } from "node:test";
import assert from "node:assert/strict";
import { giornoPrima, intervalloPreset } from "./intervallo-preset.ts";
import { oggiItaliaISO } from "../cron/data-italia.ts";

// 00:30 del 1° dicembre a Roma, ancora 30 novembre in UTC.
const oggi = oggiItaliaISO(new Date("2026-11-30T23:30:00Z"));

test("il primo del mese 'Mese' è già il mese nuovo", () => {
  assert.deepEqual(intervalloPreset("mese", oggi), { from: "2026-12-01", to: "2026-12-01" });
  assert.deepEqual(intervalloPreset("scorso", oggi), { from: "2026-11-01", to: "2026-11-30" });
});

test("7 giorni comprende oggi e i sei precedenti, anche a cavallo d'anno", () => {
  assert.deepEqual(intervalloPreset("7", "2027-01-02"), { from: "2026-12-27", to: "2027-01-02" });
});

test("un preset sconosciuto vale come 'Mese'", () => {
  assert.deepEqual(intervalloPreset("boh", "2026-11-15"), { from: "2026-11-01", to: "2026-11-15" });
});

test("giornoPrima attraversa mese e cambio dell'ora", () => {
  assert.equal(giornoPrima("2026-12-01"), "2026-11-30");
  assert.equal(giornoPrima("2026-03-30"), "2026-03-29");
});
