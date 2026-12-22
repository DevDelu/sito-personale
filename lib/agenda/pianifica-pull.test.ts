import { test } from "node:test";
import assert from "node:assert/strict";
import { aGruppi, pianificaPull, type RigaLocale } from "./pianifica-pull.ts";

const g = (id: string, altro = {}) => ({
  google_event_id: id, cancellato: false, titolo: "T", descrizione: null, luogo: null,
  data_inizio: "2026-12-23T15:00:00+01:00", data_fine: "2026-12-23T16:00:00+01:00", tutto_il_giorno: false, ...altro,
});
const l = (id: string, altro = {}): RigaLocale => ({
  google_event_id: id, sync_status: "synced", titolo: "T", descrizione: null, luogo: null,
  data_inizio: "2026-12-23T14:00:00+00:00", data_fine: "2026-12-23T15:00:00+00:00", tutto_il_giorno: false, ...altro,
});

test("un evento uguale non si riscrive, anche se il fuso è scritto in modo diverso", () => {
  assert.deepEqual(pianificaPull([g("a")], [l("a")]), { cancella: [], scrivi: [] });
});

test("nuovi e cambiati si scrivono, i cancellati si tolgono solo se ci sono", () => {
  const p = pianificaPull([g("nuovo"), g("b", { titolo: "Altro" }), g("c", { cancellato: true }), g("mai", { cancellato: true })], [l("b"), l("c")]);
  assert.deepEqual(p.scrivi.map((r) => r.google_event_id), ["nuovo", "b"]);
  assert.deepEqual(p.cancella, ["c"]);
});

test("una modifica di Radar in attesa di invio non viene sovrascritta", () => {
  assert.deepEqual(pianificaPull([g("a", { titolo: "Vecchio" })], [l("a", { sync_status: "pending_push" })]).scrivi, []);
});

test("lo stesso evento due volte: vale l'ultimo, una riga sola", () => {
  const { scrivi } = pianificaPull([g("a", { titolo: "1" }), g("a", { titolo: "2" })], []);
  assert.deepEqual(scrivi.map((r) => r.titolo), ["2"]);
});

test("aGruppi", () => assert.deepEqual(aGruppi([1, 2, 3], 2), [[1, 2], [3]]));
