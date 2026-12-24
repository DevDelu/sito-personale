import { test } from "node:test";
import assert from "node:assert/strict";
import { crescita, etichettaAsse, nelPeriodo, senzaVuotoIniziale, tacche, tracciato, variazione, type Punto } from "./andamento.ts";

const p = (data: string, btc: number, acq: number): Punto => ({ data, totale: btc, btc, acq_btc: acq, acq_totale: acq });

test("la variazione distingue acquisti e guadagno", () => {
  const v = variazione(p("2026-01-01", 100, 100), p("2026-02-01", 180, 150), ["btc"]);
  assert.deepEqual({ ...v, percento: Math.round(v.percento! * 10) / 10 }, { totale: 80, acquisti: 50, guadagno: 30, percento: 20 });
});

test("un gruppo comprato durante il periodo parte da zero", () => {
  const v = variazione({ data: "2026-01-01", totale: 0 }, p("2026-02-01", 90, 100), ["btc"]);
  assert.equal(v.guadagno, -10);
  assert.equal(v.percento, -10);
});

test("senza valore non si inventa una percentuale", () => {
  assert.equal(variazione(undefined, undefined, ["btc"]).percento, null);
});

test("tacche tonde che contengono minimo e massimo", () => {
  const t = tacche(45210, 61080);
  assert.ok(t[0] <= 45210 && t[t.length - 1] >= 61080);
  assert.deepEqual(t, [45000, 50000, 55000, 60000, 65000]);
  assert.ok(tacche(100, 100).length >= 2);
});

test("etichette dell'asse mai doppie", () => {
  for (const [a, b] of [[59400, 59900], [59400, 59460], [12, 13], [0, 61000]]) {
    const t = tacche(a, b);
    const e = t.map((v) => etichettaAsse(v, t[1] - t[0]));
    assert.equal(new Set(e).size, e.length, e.join(" "));
  }
});

test("la linea si interrompe dove manca il valore", () => {
  assert.equal(tracciato([1, 2, null, 3], (i) => i, (v) => v), "M0.0 1.0L1.0 2.0M3.0 3.0");
});

test("periodo a date, anche con un solo estremo", () => {
  const punti = ["2026-01-01", "2026-01-02", "2026-01-03"].map((data) => ({ data }));
  assert.equal(nelPeriodo(punti, { tipo: "date", dal: "2026-01-02", al: "" }).length, 2);
  assert.equal(nelPeriodo(punti, { tipo: "date", dal: "", al: "2026-01-01" }).length, 1);
});

test("i giorni a zero prima del primo prezzo si saltano", () => {
  assert.equal(senzaVuotoIniziale([{ totale: 0 }, { totale: 0 }, { totale: 5 }, { totale: 0 }]).length, 2);
  assert.equal(senzaVuotoIniziale([{ totale: 0 }]).length, 0);
});

test("crescita in percentuale: un acquisto non la fa salire", () => {
  const c = crescita([p("2026-01-01", 100, 100), p("2026-01-02", 110, 100), p("2026-01-03", 160, 150)], "btc");
  assert.deepEqual(c.map((n) => Math.round(n! * 10) / 10), [0, 10, 6.7]);
});
