import { test } from "node:test";
import assert from "node:assert/strict";
import { creaPassi, durataMinuti, obiettivo, passoDaRiprendere } from "./passi.ts";
import { commentoFinale, consiglioInPausa } from "./consigli.ts";
import type { SchedaEsercizioConNome } from "./types.ts";

let n = 0;
const riga = (o: Partial<SchedaEsercizioConNome>): SchedaEsercizioConNome => ({
  id: `r${++n}`, scheda_id: "s", esercizio_id: "e", blocco: "A", ordine: n, tipo_riga: "normale", target_serie: null,
  target_rip_min: null, target_rip_max: null, target_peso: null, target_tempo_sec: null, riposo_sec: null, rounds: null,
  lavoro_sec: null, pausa_sec: null, zona_corporea: null, note: null, giri: null, pausa_giro_sec: null, per_lato: false,
  esercizio_nome: "Trazioni", tipo_metrica: "serie_rip", attrezzatura: null, ...o,
});
const forma = (r: SchedaEsercizioConNome[]) => creaPassi(r).map((p) => (p.tipo === "riposo" ? `-${p.sec}` : `${p.riga.esercizio_nome}${p.giro}${p.lato?.[0] ?? ""}`));

test("circuito: tutti gli esercizi, pausa, da capo; i lati sono due passi", () => {
  const r = [
    riga({ esercizio_nome: "T", giri: 2, pausa_giro_sec: 90, target_rip_max: 6 }),
    riga({ esercizio_nome: "P", giri: 2, pausa_giro_sec: 90, target_tempo_sec: 20, per_lato: true }),
    riga({ esercizio_nome: "S", blocco: "B", giri: 1, pausa_giro_sec: 0, target_tempo_sec: 30 }),
  ];
  assert.deepEqual(forma(r), ["T1", "P1s", "P1d", "-90", "T2", "P2s", "P2d", "-45", "S1"]);
});

test("schede di prima: superserie alternata, round a tempo, riposo finale tolto", () => {
  const r = [
    riga({ esercizio_nome: "C", tipo_riga: "circuito", rounds: 2, lavoro_sec: 40, pausa_sec: 15 }),
    riga({ esercizio_nome: "T", blocco: "B", target_serie: 2, riposo_sec: 100 }),
    riga({ esercizio_nome: "D", blocco: "B", target_serie: 1, riposo_sec: 60, target_rip_max: 12 }),
  ];
  assert.deepEqual(forma(r), ["C1", "-15", "C2", "T1", "-100", "D1", "-60", "T2"]);
});

test("si riprende dal primo passo non registrato", () => {
  const r = [riga({ giri: 2, pausa_giro_sec: 60, target_rip_max: 6 }), riga({ giri: 2, pausa_giro_sec: 60, target_rip_max: 6 })];
  const passi = creaPassi(r);
  assert.equal(passoDaRiprendere(passi, []), 0);
  assert.equal(passoDaRiprendere(passi, [{ scheda_esercizio_id: r[0].id }, { scheda_esercizio_id: r[1].id }]), 3);
  assert.equal(passoDaRiprendere(passi, [0, 1, 0, 1].map((i) => ({ scheda_esercizio_id: r[i].id }))), passi.length);
});

test("il trainer vede il calo nella pausa e il massimo alla fine", () => {
  const r = riga({ giri: 2, pausa_giro_sec: 60, target_rip_min: 4, target_rip_max: 6 });
  const pausa = { tipo: "riposo" as const, blocco: "A", giro: 2, giri: 3, sec: 60, cambio: false };
  const fatte = [6, 3].map((rip, i) => ({ rigaId: r.id, nome: "Trazioni", giro: i + 1, rip }));
  assert.match(consiglioInPausa(pausa, fatte, null, [r]).testo, /da 6 a 3/);
  assert.doesNotMatch(commentoFinale("allenamento", [r], fatte), /massimo/);
  assert.match(commentoFinale("allenamento", [r], fatte.map((f) => ({ ...f, rip: 6 }))), /massimo in: trazioni/);
});

test("testi e durata", () => {
  assert.equal(obiettivo(riga({ target_rip_min: 4, target_rip_max: 6 })), "4-6 ripetizioni");
  assert.equal(obiettivo(riga({ target_tempo_sec: 20, per_lato: true })), "20 secondi per lato");
  assert.equal(obiettivo(riga({})), "più ripetizioni che puoi");
  assert.equal(durataMinuti([riga({ target_tempo_sec: 55, giri: 2, pausa_giro_sec: 60 })]), 3);
});
