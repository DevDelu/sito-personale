import { test } from "node:test";
import assert from "node:assert/strict";
import { mezzanotteItaliaEpoch } from "./data-italia.ts";

test("mezzanotte italiana in secondi: CET, CEST e giorni del cambio d'ora", () => {
  const iso = (d: string) => new Date(mezzanotteItaliaEpoch(d) * 1000).toISOString();
  assert.equal(iso("2026-12-03"), "2026-12-02T23:00:00.000Z");
  assert.equal(iso("2026-07-15"), "2026-07-14T22:00:00.000Z");
  assert.equal(iso("2026-03-29"), "2026-03-28T23:00:00.000Z");
  assert.equal(iso("2026-10-25"), "2026-10-24T22:00:00.000Z");
});
