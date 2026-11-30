import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { oggiItaliaISO } from "./data-italia.ts";

test("dopo la mezzanotte italiana oggi è già il giorno nuovo", () => {
  // 00:30 del 1° dicembre a Roma, ancora 30 novembre in UTC
  assert.equal(oggiItaliaISO(new Date("2026-11-30T23:30:00Z")), "2026-12-01");
  // con l'ora legale la finestra arriva alle 02:00
  assert.equal(oggiItaliaISO(new Date("2026-06-30T22:30:00Z")), "2026-07-01");
});

// Le date salvate (o proposte nei moduli) non devono tornare a calcolarsi in UTC.
for (const file of [
  "app/(private)/alimentazione/profilo/peso-form.tsx",
  "app/(private)/spese/nuovo/add-transaction-form.tsx",
  "app/(private)/carte/actions.ts",
  "app/(private)/allenamenti/actions.ts",
]) {
  test(`${file} usa la data italiana`, () => {
    const sorgente = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    assert.match(sorgente, /oggiItaliaISO\(\)/);
    assert.doesNotMatch(sorgente, /new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
  });
}
