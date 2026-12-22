import { test } from "node:test";
import assert from "node:assert/strict";
import { ASSENZA_PER_RIPARTIRE_MS, vaiAllaHome } from "./avvio.ts";

const base = { installata: true, path: "/spese", hash: "", motivo: "apertura" as const };

test("all'apertura dell'app installata si va alla home", () => {
  assert.equal(vaiAllaHome(base), true);
  assert.equal(vaiAllaHome({ ...base, path: "/oggi" }), false);
  assert.equal(vaiAllaHome({ ...base, installata: false }), false);
});

test("notifiche e sessione di allenamento restano dove sono", () => {
  assert.equal(vaiAllaHome({ ...base, path: "/agenda", hash: "#da-notifica" }), false);
  assert.equal(vaiAllaHome({ ...base, path: "/allenamenti/sessione/abc" }), false);
});

test("al ritorno dal background solo dopo mezz'ora", () => {
  assert.equal(vaiAllaHome({ ...base, motivo: "ritorno", assenteDaMs: 60_000 }), false);
  assert.equal(vaiAllaHome({ ...base, motivo: "ritorno", assenteDaMs: ASSENZA_PER_RIPARTIRE_MS }), true);
});
