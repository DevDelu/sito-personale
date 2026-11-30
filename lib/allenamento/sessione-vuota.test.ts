import { test } from "node:test";
import assert from "node:assert/strict";
import { sessioneDaRiusare, type SessioneCandidata } from "./sessione-vuota.ts";

const adesso = Date.parse("2026-11-30T10:00:00Z");
const vuota = (id: string, created_at = "2026-11-30T09:00:00Z", extra: Partial<SessioneCandidata> = {}) => ({
  id,
  created_at,
  durata_min: null,
  sensazione: null,
  note: null,
  ...extra,
});

test("riprende la più recente tra le vuote", () => {
  const candidate = [vuota("a", "2026-11-30T08:00:00Z"), vuota("b")];
  assert.equal(sessioneDaRiusare(candidate, new Set(), adesso), "b");
});

test("non riprende una sessione con serie, durata, voto o note", () => {
  const candidate = [
    vuota("serie"),
    vuota("durata", undefined, { durata_min: 40 }),
    vuota("voto", undefined, { sensazione: 3 }),
    vuota("note", undefined, { note: "prova" }),
  ];
  assert.equal(sessioneDaRiusare(candidate, new Set(["serie"]), adesso), null);
});

test("dopo sei ore ne parte una nuova", () => {
  assert.equal(sessioneDaRiusare([vuota("vecchia", "2026-11-30T03:59:00Z")], new Set(), adesso), null);
});
