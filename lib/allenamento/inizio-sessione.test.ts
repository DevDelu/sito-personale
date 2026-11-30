import { test } from "node:test";
import assert from "node:assert/strict";
import { dimenticaInizio, ETA_MASSIMA_MS, leggiInizio, segnaInizio } from "./inizio-sessione.ts";

function finto() {
  const m = new Map<string, string>();
  const disco = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
  return () => disco;
}

test("dopo un ricaricamento vale il primo inizio", () => {
  const disco = finto();
  assert.equal(segnaInizio("s", disco, 1000), 1000);
  assert.equal(segnaInizio("s", disco, 5000), 1000);
  assert.equal(leggiInizio("s", disco, 5000), 1000);
});

test("un inizio troppo vecchio si sostituisce, e senza memoria non si rompe", () => {
  const disco = finto();
  segnaInizio("s", disco, 1000);
  const domani = 1000 + ETA_MASSIMA_MS + 1;
  assert.equal(leggiInizio("s", disco, domani), null);
  assert.equal(segnaInizio("s", disco, domani), domani);
  const negato = () => {
    throw new Error("negato");
  };
  assert.equal(segnaInizio("s", negato, 7), 7);
});

test("dopo il salvataggio l'inizio si dimentica: la durata salvata non si riscrive", () => {
  const disco = finto();
  segnaInizio("s", disco, 1000);
  dimenticaInizio("s", disco);
  assert.equal(leggiInizio("s", disco, 5000), null);
});
