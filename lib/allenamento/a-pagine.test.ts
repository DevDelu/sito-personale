import { test } from "node:test";
import assert from "node:assert/strict";
import { leggiAPagine } from "./a-pagine.ts";

const righe = Array.from({ length: 25 }, (_, i) => i);
const pagina = async (da: number, a: number) => ({ data: righe.slice(da, a + 1), error: null });

test("legge tutte le pagine, anche quando l'ultima è piena", async () => {
  assert.deepEqual((await leggiAPagine(pagina, 10)).data, righe);
  assert.equal((await leggiAPagine(pagina, 5)).data?.length, 25);
});

test("un errore a metà non restituisce un elenco incompleto", async () => {
  const rotta = async (da: number, a: number) => (da > 0 ? { data: null, error: { message: "no" } } : pagina(da, a));
  const r = await leggiAPagine(rotta, 10);
  assert.equal(r.data, null);
  assert.equal(r.error?.message, "no");
});
