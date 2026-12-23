import { test } from "node:test";
import assert from "node:assert/strict";
import { colonneMomento, leggiMomento, MOMENTI, momentoDi } from "./momenti.ts";

const ora = (iso: string) => Number(iso.slice(11, 13));

test("uno spuntino detto alle 14:16 resta spuntino, non diventa merenda", () => {
  const m = leggiMomento("spuntino")!;
  assert.equal(momentoDi({ ...colonneMomento(m), created_at: "2026-12-23T14:16" }, ora), "spuntino-mattina");
  assert.equal(momentoDi({ ...colonneMomento(leggiMomento("merenda")!), created_at: "2026-12-23T11:00" }, ora), "spuntino-pomeriggio");
});

test("i pasti di prima, senza momento, si distinguono ancora dall'ora", () => {
  assert.equal(momentoDi({ tipo_pasto: "spuntino", momento: null, created_at: "2026-12-20T11:00" }, ora), "spuntino-mattina");
  assert.equal(momentoDi({ tipo_pasto: "spuntino", created_at: "2026-12-20T16:00" }, ora), "spuntino-pomeriggio");
});

test("ogni momento va e torna; valori sconosciuti rifiutati", () => {
  for (const { chiave } of MOMENTI) assert.equal(momentoDi({ ...colonneMomento(chiave), created_at: "2026-12-20T03:00" }, ora), chiave);
  assert.equal(leggiMomento("brunch"), null);
  assert.equal(leggiMomento(undefined), null);
});
