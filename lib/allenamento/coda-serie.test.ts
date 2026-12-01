import { test } from "node:test";
import assert from "node:assert/strict";
import { creaCodaSerie } from "./coda-serie.ts";

function finto() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

test("le serie in sospeso sopravvivono a un ricaricamento", () => {
  const disco = finto();
  creaCodaSerie("s", () => disco).aggiungi({ id: "a", scheda_esercizio_id: "e" });
  assert.deepEqual(creaCodaSerie("s", () => disco).leggi().map((s) => s.id), ["a"]);
  assert.deepEqual(creaCodaSerie("altra", () => disco).leggi(), []);
});

test("togli rimuove solo la serie confermata e lo stesso id non si duplica", () => {
  const disco = finto();
  const coda = creaCodaSerie("s", () => disco);
  coda.aggiungi({ id: "a", scheda_esercizio_id: "e" });
  coda.aggiungi({ id: "a", scheda_esercizio_id: "e" });
  coda.aggiungi({ id: "b", scheda_esercizio_id: "e" });
  coda.togli("a");
  assert.deepEqual(creaCodaSerie("s", () => disco).leggi().map((s) => s.id), ["b"]);
});

test("con localStorage negato o corrotto la coda resta in memoria", () => {
  const coda = creaCodaSerie("s", () => {
    throw new Error("negato");
  });
  coda.aggiungi({ id: "a", scheda_esercizio_id: "e" });
  assert.equal(coda.leggi().length, 1);
  const corrotto = { ...finto(), getItem: () => "{no" };
  assert.deepEqual(creaCodaSerie("s", () => corrotto).leggi(), []);
});

test("due code sulla stessa sessione non si sovrascrivono a vicenda", () => {
  const disco = finto();
  const vecchia = creaCodaSerie("s", () => disco);
  vecchia.aggiungi({ id: "a", scheda_esercizio_id: "e" });
  creaCodaSerie("s", () => disco).aggiungi({ id: "b", scheda_esercizio_id: "e" });
  vecchia.togli("a");
  assert.deepEqual(creaCodaSerie("s", () => disco).leggi().map((s) => s.id), ["b"]);
});

test("se la scrittura fallisce valgono le serie in memoria", () => {
  const disco = {
    ...finto(),
    setItem: () => {
      throw new Error("pieno");
    },
  };
  const coda = creaCodaSerie("s", () => disco);
  coda.aggiungi({ id: "a", scheda_esercizio_id: "e" });
  coda.aggiungi({ id: "b", scheda_esercizio_id: "e" });
  assert.deepEqual(coda.leggi().map((s) => s.id), ["a", "b"]);
});
