import { test } from "node:test";
import assert from "node:assert/strict";
import { costoMensile, corrisponde, scadenzaCorrente, statoAttesa, suggerimenti, type PagamentoAtteso } from "./attesi.ts";

const base: PagamentoAtteso = {
  id: "a",
  nome: "Luce",
  contiene: "enel",
  importo: 60,
  tolleranza_pct: 10,
  cadenza: "bimestrale",
  prima_scadenza: "2026-01-15",
  attivo: true,
};
const mov = (data: string, importo: number, titolo = "ENEL ENERGIA SPA") => ({ id: data, titolo, descrizione: null, importo, data });

test("scadenza corrente: ultima della serie entro oggi + 7 giorni", () => {
  assert.equal(scadenzaCorrente(base, "2026-12-21"), "2026-11-15");
  assert.equal(scadenzaCorrente(base, "2027-01-09"), "2027-01-15");
  assert.equal(scadenzaCorrente(base, "2025-12-01"), "2026-01-15");
  assert.equal(scadenzaCorrente({ cadenza: "mensile", prima_scadenza: "2026-01-31" }, "2026-03-10"), "2026-02-28");
  assert.equal(scadenzaCorrente({ cadenza: "annuale", prima_scadenza: "2024-06-01" }, "2026-12-21"), "2026-06-01");
});

test("pagato se un movimento che corrisponde cade vicino alla scadenza", () => {
  const s = statoAttesa(base, [mov("2026-11-17", 61.5), mov("2026-09-15", 58)], "2026-12-21");
  assert.equal(s.stato, "pagato");
  assert.ok(s.stato === "pagato" && s.prossima === "2027-01-15" && s.diversoDi === null && s.movimento.data === "2026-11-17");
});

test("importo cambiato oltre la tolleranza", () => {
  const s = statoAttesa(base, [mov("2026-11-14", 80)], "2026-12-21");
  assert.ok(s.stato === "pagato" && s.diversoDi === 20);
});

test("in arrivo e in ritardo", () => {
  assert.deepEqual(statoAttesa(base, [], "2027-01-10"), { stato: "in-arrivo", scadenza: "2027-01-15", giorni: 5 });
  assert.deepEqual(statoAttesa(base, [], "2026-11-17"), { stato: "in-arrivo", scadenza: "2026-11-15", giorni: 0 });
  assert.deepEqual(statoAttesa(base, [mov("2026-09-15", 60)], "2026-12-21"), { stato: "in-ritardo", scadenza: "2026-11-15", giorni: 36 });
});

test("corrisponde cerca in titolo e descrizione senza maiuscole", () => {
  assert.ok(corrisponde({ id: "1", titolo: null, descrizione: "Addebito NETFLIX.COM", importo: 1, data: "2026-01-01" }, "netflix"));
  assert.ok(!corrisponde(mov("2026-01-01", 1), "  "));
});

test("costo mensile e suggerimenti", () => {
  assert.equal(costoMensile([base, { ...base, importo: 120, cadenza: "annuale" }, { ...base, attivo: false }]), 40);
  const s = suggerimenti(
    [
      { chiave: "netflix", addebiti: [], titolo: "Netflix 12", cadenza: "mensile", importoTipico: 13.99, ultimaData: "2026-12-01", prossimaData: "2027-01-01", costoAnnuo: 168, importoAumentato: false, occorrenze: 6 },
      { chiave: "enel energia", addebiti: [], titolo: "ENEL ENERGIA", cadenza: "mensile", importoTipico: 60, ultimaData: "2026-12-01", prossimaData: "2027-01-01", costoAnnuo: 720, importoAumentato: false, occorrenze: 6 },
      { chiave: "caffè", addebiti: [], titolo: "Caffè", cadenza: "settimanale", importoTipico: 5, ultimaData: "2026-12-01", prossimaData: "2026-12-08", costoAnnuo: 260, importoAumentato: false, occorrenze: 9 },
    ],
    [base]
  );
  assert.deepEqual(s.map((x) => x.contiene), ["netflix"]);
});
