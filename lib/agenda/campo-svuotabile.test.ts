import { test } from "node:test";
import assert from "node:assert/strict";
import { campoSvuotabile } from "./campo-svuotabile.ts";

test("campo cancellato: stringa vuota, anche se salvato di nuovo prima della sync", () => {
  assert.equal(campoSvuotabile("  ", "Milano"), "");
  assert.equal(campoSvuotabile("", ""), "");
});

test("campo mai avuto: null, così Google non viene toccato", () => {
  assert.equal(campoSvuotabile("", null), null);
  assert.equal(campoSvuotabile("", undefined), null);
});

test("testo presente: ripulito dagli spazi", () => {
  assert.equal(campoSvuotabile(" Roma ", "Milano"), "Roma");
});
