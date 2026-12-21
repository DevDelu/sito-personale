import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Spostando un movimento tra spese ed entrate si copiano solo le colonne in
// COMMON_COLUMNS: quelle aggiunte da una migration vanno elencate lì.
test("il cambio tipo in blocco copia anche categoria_suggerita", () => {
  const route = readFileSync("app/api/movimenti/bulk/route.ts", "utf8");
  const elenco = route.match(/const COMMON_COLUMNS = \[([\s\S]*?)\] as const/)?.[1] ?? "";
  assert.match(elenco, /"categoria_suggerita"/);
});
