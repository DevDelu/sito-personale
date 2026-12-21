import { test } from "node:test";
import assert from "node:assert/strict";
import {
  componi, riempi, dividiMigliorato, contestoAggiuntivo, istruzioniRifinitura,
  PROFILO_DEFAULT, SEGNAPOSTO_DOCUMENTI, SEGNAPOSTO_MATERIALE, type Brief, type Progetto,
} from "./modello.ts";
import { inviabileAdAi } from "./riservato.ts";

const progetto: Progetto = {
  id: "p1", nome: "Portale fornitori", cliente: "Cliente X", riservato: false,
  obiettivo_perimetro: "Qualifica fornitori", fase_stato: "Collaudo", vincoli: null, glossario: "UAT = collaudo",
  stile_cliente: null, note: null,
};
const base: Brief = {
  target: "gemini", deliverable: "sal", progetto, richiesta: "SAL per lo sponsor",
  persone: [{ id: "a1", progetto_id: "p1", nome: "Giulia", ruolo: "Sponsor", organizzazione: null, rapporto: "cliente", note: "Vuole sintesi" }],
  documenti: [{ id: "d1", progetto_id: "p1", nome: "Verbale", testo: "testo del verbale" }],
  materiale: "appunti grezzi", lingua: "Italiano", tono: "Professionale", lunghezza: "Media",
  formato: "Google Docs", domandePrima: false, controlloQualita: true, nienteInventato: true,
};

test("Gemini: sezioni in grassetto nell'ordine giusto", () => {
  const p = componi(base, "");
  const sezioni = ["**Persona**", "**Compito**", "**Contesto**", "**Materiale da usare**", "**Documenti di riferimento**", "**Formato**", "**Regole**", "**Prima di consegnare, verifica che:**"];
  let ultimo = -1;
  for (const s of sezioni) {
    const i = p.indexOf(s);
    assert.ok(i > ultimo, s);
    ultimo = i;
  }
  assert.match(p, /Lavori con un PMO/);
  assert.ok(p.includes(PROFILO_DEFAULT));
  assert.match(p, /Giulia — Sponsor \(cliente\)\. Vuole sintesi/);
  assert.match(p, /\[DA VERIFICARE: …\]/);
});

test("Claude: tag XML e nessuna sezione in grassetto", () => {
  const p = componi({ ...base, target: "claude", formato: "File Word" }, "un consulente");
  for (const t of ["compito", "contesto_progetto", "persone_coinvolte", "materiale", "documenti", "struttura", "formato", "regole", "controllo_qualita"]) {
    assert.match(p, new RegExp(`<${t}>[\\s\\S]*</${t}>`), t);
  }
  assert.ok(!p.includes("**Persona**"));
  assert.match(p, /Lavori con un consulente\./);
});

test("bozza per l'AI: materiale e documenti restano segnaposto, il testo non c'è", () => {
  const bozza = componi(base, "", true);
  assert.ok(bozza.includes(SEGNAPOSTO_MATERIALE) && bozza.includes(SEGNAPOSTO_DOCUMENTI));
  assert.ok(!bozza.includes("appunti grezzi") && !bozza.includes("testo del verbale"));
});

test("riempi rimette materiale e documenti, anche se l'AI ha perso i segnaposto", () => {
  assert.match(riempi("**Compito**\nx\n\n{{MATERIALE}}\n\n{{DOCUMENTI}}", base), /appunti grezzi[\s\S]*testo del verbale/);
  const senza = riempi("<compito>\nx\n</compito>", { ...base, target: "claude" });
  assert.match(senza, /<materiale>\nappunti grezzi\n<\/materiale>/);
  assert.match(senza, /<documenti>[\s\S]*testo del verbale[\s\S]*<\/documenti>/);
});

test("senza materiale i segnaposto spariscono", () => {
  const b = { ...base, materiale: "", documenti: [] };
  assert.equal(riempi("a\n{{MATERIALE}}\nb\n{{DOCUMENTI}}", b), "a\n\nb");
});

test("richiesta vuota: segnata da completare", () => {
  assert.match(componi({ ...base, richiesta: "" }, ""), /\[DA COMPLETARE: descrivi cosa ti serve\]/);
});

test("istruzioni di rifinitura: chiedono di lasciare i segnaposto", () => {
  assert.match(istruzioniRifinitura("gemini"), /\{\{MATERIALE\}\} e \{\{DOCUMENTI\}\} esattamente così/);
});

test("migliora: prompt sopra la riga ---, note sotto", () => {
  assert.deepEqual(dividiMigliorato("nuovo prompt\n---\n- nota 1"), { prompt: "nuovo prompt", note: "- nota 1" });
  assert.match(contestoAggiuntivo("claude", progetto, []), /<contesto_progetto>/);
  assert.equal(contestoAggiuntivo("gemini", null, []), "");
});

test("progetto riservato: mai inviabile ad AI", () => {
  assert.equal(inviabileAdAi({ riservato: true }), false);
  assert.equal(inviabileAdAi({ riservato: false }), true);
  assert.equal(inviabileAdAi(null), true);
});

test("testo che cita un progetto o cliente riservato: bloccato", async () => {
  const { citaRiservati } = await import("./riservato.ts");
  const riservati = [{ nome: "Collibra rollout", cliente: "CA Auto Bank" }];
  assert.equal(citaRiservati("SAL per ca auto bank, collaudo", riservati), true);
  assert.equal(citaRiservati("SAL per il portale fornitori", riservati), false);
  assert.equal(citaRiservati("qualcosa", [{ nome: "AB", cliente: null }]), false);
});
