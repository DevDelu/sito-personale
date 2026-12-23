import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COLONNE_CANDIDATA, sessioneDaRiusare, type SessioneCandidata , sessioneFatta } from "./sessione-vuota.ts";

const righe = [{ id: "r", esercizio_nome: "Esercizio A", target_serie: 3 }];
const vuota = (id: string, extra: Partial<SessioneCandidata> = {}): SessioneCandidata => ({
  id,
  durata_min: null,
  sensazione: null,
  note: null,
  // jsonb non conserva l'ordine delle chiavi
  scheda_snapshot: [{ target_serie: 3, esercizio_nome: "Esercizio A", id: "r" }],
  ...extra,
});

test("riprende una sessione vuota con la stessa struttura", () => {
  assert.equal(sessioneDaRiusare([vuota("a")], new Set(), righe), "a");
});

test("non riprende una sessione con serie, durata, voto o note", () => {
  const candidate = [
    vuota("serie"),
    vuota("durata", { durata_min: 40 }),
    vuota("voto", { sensazione: 3 }),
    vuota("note", { note: "prova" }),
  ];
  assert.equal(sessioneDaRiusare(candidate, new Set(["serie"]), righe), null);
});

test("se la scheda è cambiata ne parte una nuova, lo snapshot non si tocca", () => {
  const cambiate = [{ ...righe[0], esercizio_nome: "Esercizio B" }];
  assert.equal(sessioneDaRiusare([vuota("a")], new Set(), cambiate), null);
});

test("le colonne lette esistono nelle migration di `sessioni`", () => {
  const sql = (f: string) => readFileSync(new URL(`../../supabase/${f}`, import.meta.url), "utf8");
  const tabella = /create table sessioni \(([\s\S]*?)\n\);/.exec(sql("016_allenamento.sql"))![1];
  const aggiunte = /alter table sessioni\s+add column [^;]+;/.exec(sql("019_allenamento_schede.sql"))![0];
  for (const colonna of [...COLONNE_CANDIDATA, "scheda_id", "data"]) {
    assert.match(tabella + aggiunte, new RegExp(`\\b${colonna}\\b`), colonna);
  }
});

test("una sessione aperta e mai iniziata non conta come allenamento fatto", () => {
  const niente = { durata_min: null, sensazione: null, note: null, serie: 0 };
  assert.equal(sessioneFatta(niente), false);
  assert.equal(sessioneFatta({ ...niente, note: "  " }), false);
  assert.equal(sessioneFatta({ ...niente, serie: 1 }), true);
  assert.equal(sessioneFatta({ ...niente, durata_min: 40 }), true);
  assert.equal(sessioneFatta({ ...niente, sensazione: 3 }), true);
});
