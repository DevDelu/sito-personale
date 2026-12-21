import { test } from "node:test";
import assert from "node:assert/strict";
import { validaRigheSpese, validaRigheTransazioni } from "./righe-import.ts";

const spesa = { tipo: "spesa", data: "2026-12-01", importo: 12.5, categoria: "Spesa", titolo: "Carrefour", descrizione: null, nominativo: null, dettaglio: null, fonte: "intesa" };
const tx = { asset_id: "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90", tipo: "buy", quantita: 2, prezzo_unitario: 100, data: "2026-11-30", note: null };

test("righe valide passano", () => {
  assert.deepEqual(validaRigheSpese([spesa]), { ok: true });
  assert.deepEqual(validaRigheTransazioni([tx]), { ok: true });
});

test("vuoto o non elenco: rifiutato", () => {
  assert.equal(validaRigheSpese([]).ok, false);
  assert.equal(validaRigheSpese("x").ok, false);
});

test("importi negativi, zero, infiniti o stringhe: rifiutati", () => {
  for (const importo of [-1, 0, Infinity, "12", NaN, 1e9]) {
    assert.equal(validaRigheSpese([{ ...spesa, importo }]).ok, false, String(importo));
  }
});

test("date impossibili o in altro formato: rifiutate", () => {
  for (const data of ["2026-02-30", "01/12/2026", "2026-12-1", 20261201]) {
    assert.equal(validaRigheSpese([{ ...spesa, data }]).ok, false, String(data));
  }
});

test("tipo e fonte fuori elenco: rifiutati", () => {
  assert.equal(validaRigheSpese([{ ...spesa, tipo: "regalo" }]).ok, false);
  assert.equal(validaRigheSpese([{ ...spesa, fonte: "banca" }]).ok, false);
  assert.equal(validaRigheTransazioni([{ ...tx, tipo: "swap" }]).ok, false);
});

test("transazione: asset non uuid o quantità a zero rifiutati, prezzo null ammesso", () => {
  assert.equal(validaRigheTransazioni([{ ...tx, asset_id: "1; drop" }]).ok, false);
  assert.equal(validaRigheTransazioni([{ ...tx, quantita: 0 }]).ok, false);
  assert.deepEqual(validaRigheTransazioni([{ ...tx, prezzo_unitario: null }]), { ok: true });
});

test("l'errore dice quale riga", () => {
  const esito = validaRigheSpese([spesa, { ...spesa, titolo: "" }]);
  assert.deepEqual(esito, { ok: false, errore: "Riga 2: titolo non valido." });
});

test("idValidi: solo uuid, senza doppioni", async () => {
  const { idValidi } = await import("./righe-import.ts");
  const id = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";
  assert.deepEqual(idValidi([id, id]), [id]);
  assert.equal(idValidi([]), null);
  assert.equal(idValidi(["1"]), null);
  assert.equal(idValidi("x"), null);
});
