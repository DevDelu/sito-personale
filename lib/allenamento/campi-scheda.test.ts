import { test } from "node:test";
import assert from "node:assert/strict";
import { campiVisibili, cercaEsercizi, valoreCampo, valoriIniziali } from "./campi-scheda.ts";
import type { SchedaEsercizioConNome } from "./types.ts";

const riga = (r: Partial<SchedaEsercizioConNome>): SchedaEsercizioConNome => ({
  id: "1", scheda_id: "s", esercizio_id: "e", blocco: "A", ordine: 1, tipo_riga: "normale", target_serie: null, target_rip_min: null,
  target_rip_max: null, target_peso: null, target_tempo_sec: null, riposo_sec: null, rounds: null, lavoro_sec: null, pausa_sec: null,
  zona_corporea: null, note: null, esercizio_nome: "Trazioni", tipo_metrica: "serie_rip", attrezzatura: null,
  giri: null, pausa_giro_sec: null, per_lato: false, ...r,
});
const nomi = (r: Partial<SchedaEsercizioConNome>) => campiVisibili(riga(r)).map((c) => c.campo);

test("si vedono solo i campi che servono, più quelli già compilati", () => {
  assert.deepEqual(nomi({}), ["target_serie", "target_rip_min", "target_rip_max", "riposo_sec"]);
  assert.deepEqual(nomi({ target_peso: 10 }), ["target_serie", "target_rip_min", "target_rip_max", "target_peso", "riposo_sec"]);
  assert.deepEqual(nomi({ tipo_metrica: "tempo" }), ["target_serie", "target_tempo_sec", "riposo_sec"]);
  assert.deepEqual(nomi({ tipo_riga: "circuito" }), ["rounds", "lavoro_sec", "pausa_sec"]);
});

test("numeri: virgola per i chili, vuoto toglie, testo e decimali fuori posto no", () => {
  assert.equal(valoreCampo("12,5", "target_peso"), 12.5);
  assert.equal(valoreCampo(" ", "target_serie"), null);
  assert.equal(valoreCampo("tre", "target_serie"), undefined);
  assert.equal(valoreCampo("3,5", "target_serie"), undefined);
  assert.equal(valoreCampo("-1", "riposo_sec"), undefined);
});

test("esercizio nuovo: riprende i valori dell'ultimo simile", () => {
  assert.equal(valoriIniziali("serie_rip", []).target_serie, 3);
  const v = valoriIniziali("serie_rip", [riga({ target_serie: 5, target_rip_min: 4, target_rip_max: 6, riposo_sec: 120 })]);
  assert.deepEqual([v.target_serie, v.target_rip_min, v.target_rip_max, v.riposo_sec], [5, 4, 6, 120]);
  assert.equal(valoriIniziali("tempo", []).target_rip_min, null);
});

test("ricerca: senza accenti, parole in ogni ordine, prima chi inizia così", () => {
  const c = ["Goblet Squat", "Squat", "Alzate laterali", "Push-up"].map((nome) => ({ nome }));
  assert.deepEqual(cercaEsercizi(c, "squat").map((e) => e.nome), ["Squat", "Goblet Squat"]);
  assert.deepEqual(cercaEsercizi(c, "laterali alzate").map((e) => e.nome), ["Alzate laterali"]);
});
