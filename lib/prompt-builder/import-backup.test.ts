import { test } from "node:test";
import assert from "node:assert/strict";
import { mappaBackup, BackupNonValido } from "./import-backup.ts";

const backup = {
  me: "un PMO",
  projects: [
    { id: "p1", name: "Portale", client: "X", restricted: false, goal: "g", phase: "f", cons: "", glos: "", style: "", notes: "", updated: 1 },
    { id: "p2", name: "CAAB", client: "CA Auto Bank", restricted: true },
    { id: "", name: "senza id" },
  ],
  actors: [
    { id: "a1", projectId: "p1", name: "Giulia", role: "Sponsor", org: "X", rel: "cliente", notes: "n" },
    { id: "a2", projectId: "sconosciuto", name: "Orfano" },
  ],
  docs: [{ id: "d1", projectId: "p1", name: "Verbale", text: "testo", added: 1 }],
  history: [{ id: "h1", at: 1700000000000, projectId: "p1", pname: "Portale", del: "Email", target: "claude", ask: "a", prompt: "p" }],
};

test("mappa i campi dell'artefatto sulle colonne nuove", () => {
  const m = mappaBackup(backup);
  assert.equal(m.profilo, "un PMO");
  assert.deepEqual(m.progetti.map((p) => [p.id_esterno, p.nome, p.riservato]), [["p1", "Portale", false], ["p2", "CAAB", true]]);
  assert.equal(m.progetti[0].obiettivo_perimetro, "g");
  assert.equal(m.progetti[0].vincoli, null);
  assert.deepEqual(m.persone.map((a) => [a.id_esterno, a.progetto_esterno, a.organizzazione]), [["a1", "p1", "X"]]);
  assert.equal(m.documenti[0].testo, "testo");
  assert.equal(m.cronologia[0].target, "claude");
  assert.equal(m.cronologia[0].created_at, new Date(1700000000000).toISOString());
});

test("stesso backup due volte: stesse chiavi esterne, quindi nessun doppione con l'upsert", () => {
  const a = mappaBackup(backup);
  const b = mappaBackup(JSON.parse(JSON.stringify(backup)));
  assert.deepEqual(a, { ...b, cronologia: a.cronologia });
  assert.deepEqual(a.progetti.map((p) => p.id_esterno), b.progetti.map((p) => p.id_esterno));
});

test("file che non è un backup: errore chiaro", () => {
  assert.throws(() => mappaBackup([]), BackupNonValido);
  assert.throws(() => mappaBackup({ foo: 1 }), BackupNonValido);
});
