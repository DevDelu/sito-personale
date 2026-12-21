import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDelTipo, categoriaPerNuovoTipo } from "./categoria-per-tipo.ts";

const categorie = [
  { id: "s-cibo", nome: "Alimentari", tipo: "spesa" },
  { id: "s-regali", nome: "Regali", tipo: "spesa" },
  { id: "e-regali", nome: "regali", tipo: "entrata" },
  { id: "e-altro", nome: "Altro", tipo: "entrata" },
];

test("una spesa che diventa entrata non tiene la categoria delle spese", () => {
  assert.equal(categoriaPerNuovoTipo("s-cibo", categorie, "entrata"), "e-altro");
});

test("se nel tipo nuovo c'è lo stesso nome vale quello", () => {
  assert.equal(categoriaPerNuovoTipo("s-regali", categorie, "entrata"), "e-regali");
});

test("categoria già giusta o assente restano come sono; senza Altro resta vuota", () => {
  assert.equal(categoriaPerNuovoTipo("e-altro", categorie, "entrata"), "e-altro");
  assert.equal(categoriaPerNuovoTipo(null, categorie, "entrata"), null);
  assert.equal(categoriaPerNuovoTipo("s-cibo", categorie.slice(0, 2), "entrata"), null);
});

test("si riconosce una categoria scelta per il tipo sbagliato", () => {
  assert.equal(categoriaDelTipo("s-cibo", categorie, "entrata"), false);
  assert.equal(categoriaDelTipo("e-altro", categorie, "entrata"), true);
});
