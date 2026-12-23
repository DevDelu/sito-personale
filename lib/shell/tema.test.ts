import test from "node:test";
import assert from "node:assert/strict";
import { SCRIPT_TEMA, eBuio, prossimoCambio, sceltaTema, temaApp } from "./tema.ts";

const t = (iso: string) => Date.parse(iso);

test("buio dal tramonto all'alba, in inverno e in estate", () => {
  assert.equal(eBuio(t("2026-12-23T17:30:00+01:00")), true); // il caso segnalato da Lorenzo
  assert.equal(eBuio(t("2026-12-23T16:30:00+01:00")), false);
  assert.equal(eBuio(t("2026-12-23T07:45:00+01:00")), true);
  assert.equal(eBuio(t("2026-12-23T08:30:00+01:00")), false);
  assert.equal(eBuio(t("2026-06-21T21:00:00+02:00")), false);
  assert.equal(eBuio(t("2026-06-21T21:45:00+02:00")), true);
});

test("il cambio cade entro pochi minuti dal tramonto vero (Torino, 16:52)", () => {
  const tramonto = prossimoCambio(t("2026-12-23T12:00:00+01:00"));
  assert.ok(Math.abs(tramonto - t("2026-12-23T16:52:00+01:00")) < 8 * 60_000, new Date(tramonto).toISOString());
});

test("la scelta a mano vale fino al cambio dopo", () => {
  const sera = t("2026-12-23T18:00:00+01:00");
  const scelta = sceltaTema("light", sera);
  assert.equal(temaApp(sera, null), "dark");
  assert.equal(temaApp(sera + 3_600_000, scelta), "light");
  assert.equal(temaApp(t("2026-12-24T18:00:00+01:00"), scelta), "dark");
  assert.equal(temaApp(sera, "rotto"), "dark");
});

test("lo script in testa decide come la funzione; il sito pubblico resta com'era", () => {
  const prova = (path: string, ms: number, memoria: Record<string, string> = {}, sistemaScuro = false) => {
    let tema = "";
    const finta = class extends Date {
      static now() {
        return ms;
      }
    };
    new Function("document", "location", "localStorage", "matchMedia", "Date", SCRIPT_TEMA)(
      { documentElement: { setAttribute: (_: string, v: string) => (tema = v) } },
      { pathname: path },
      { getItem: (k: string) => memoria[k] ?? null },
      () => ({ matches: sistemaScuro }),
      finta
    );
    return tema;
  };
  for (let h = 0; h < 24; h++) {
    const ms = t("2026-12-23T00:10:00+01:00") + h * 3_600_000;
    assert.equal(prova("/oggi", ms), temaApp(ms, null), String(h));
  }
  const sera = t("2026-12-23T18:00:00+01:00");
  assert.equal(prova("/spese/gestione", sera, { "tema-app": sceltaTema("light", sera) }), "light");
  assert.equal(prova("/oggi", sera, { theme: "light" }), "dark");
  assert.equal(prova("/", sera), "light");
  assert.equal(prova("/", sera, {}, true), "dark");
  assert.equal(prova("/en", sera, { theme: "dark" }), "dark");
});
