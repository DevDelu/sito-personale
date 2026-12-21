import { test } from "node:test";
import assert from "node:assert/strict";
import { applicaCategorizzazione } from "./apply.ts";
import { testoContiene, type RegolaUtente } from "./regole-utente.ts";
import type { RawTransaction } from "@/lib/parsers/raw-crypto";

const raw = (descrizione: string, over: Partial<RawTransaction> = {}): RawTransaction => ({
  data: "2026-12-01", importo: 10, tipo: "spesa", descrizioneGrezza: descrizione, dettagliGrezzi: descrizione,
  categoriaBanca: null, fonte: "intesa", ...over,
});
const regola = (over: Partial<RegolaUtente>): RegolaUtente => ({
  id: "r", ordine: 0, contiene: "netflix", tipo: "tutti", fonte: null, azione: "categoria", categoria: "Abbonamenti",
  titolo: null, attiva: true, ...over,
});

test("la tua regola vince su quelle del codice", () => {
  const { categorizzate } = applicaCategorizzazione([raw("Pagamento POS NETFLIX.COM")], [regola({})]);
  assert.equal(categorizzate[0].categoria, "Abbonamenti");
  assert.equal(categorizzate[0].daVerificare, false);
  assert.equal(categorizzate[0].titolo, "Pagamento POS NETFLIX.COM");
});

test("titolo fisso, filtri su tipo e fonte, regole spente ignorate", () => {
  const r = [regola({ titolo: "Netflix", tipo: "spesa", fonte: "intesa" })];
  assert.equal(applicaCategorizzazione([raw("netflix")], r).categorizzate[0].titolo, "Netflix");
  assert.notEqual(applicaCategorizzazione([raw("netflix", { tipo: "entrata" })], r).categorizzate[0].categoria, "Abbonamenti");
  assert.notEqual(applicaCategorizzazione([raw("netflix", { fonte: "crypto" })], r).categorizzate[0].categoria, "Abbonamenti");
  assert.notEqual(applicaCategorizzazione([raw("netflix")], [regola({ attiva: false })]).categorizzate[0].categoria, "Abbonamenti");
});

test("regola che scarta la riga", () => {
  const { categorizzate, escluse } = applicaCategorizzazione([raw("giroconto interno")], [regola({ contiene: "giroconto", azione: "escludi", categoria: null })]);
  assert.equal(categorizzate.length, 0);
  assert.equal(escluse.length, 1);
});

test("vale la prima regola nell'ordine scelto", () => {
  const r = [regola({ id: "b", ordine: 2, categoria: "Svago" }), regola({ id: "a", ordine: 1, categoria: "Abbonamenti" })];
  assert.equal(applicaCategorizzazione([raw("netflix")], r).categorizzate[0].categoria, "Abbonamenti");
});

test("confronto senza maiuscole e spazi doppi", () => {
  assert.equal(testoContiene("Pagamento  ESSELUNGA spa", "esselunga SPA"), true);
  assert.equal(testoContiene("abc", ""), false);
});

test("senza regole tue tutto come prima", () => {
  const a = applicaCategorizzazione([raw("qualcosa di sconosciuto")]);
  assert.equal(a.categorizzate[0].daVerificare, true);
});
