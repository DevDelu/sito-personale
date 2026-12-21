// Guardia "Budget Vercel" (vedi CLAUDE.md): nessun workflow parte da solo a
// orario fisso o a ogni deploy, e nessuno usa la produzione o le anteprime
// Vercel come ambiente di test. Nov 2026: il piano Hobby è andato in pausa per
// CPU, in gran parte per collaudi e agenti automatici.
// Per aggiungere un trigger automatico serve l'ok di Lorenzo: va messo in
// CONSENTITI con il motivo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CARTELLA = ".github/workflows";

// nome file → trigger automatici consentiti (oltre a pull_request, push e
// workflow_dispatch, che partono solo da un'azione di Lorenzo o di una PR).
const CONSENTITI = {
  // Aggiorna lo stato dei feedback dopo un deploy di produzione: non apre il
  // sito, chiama solo l'API dei feedback una volta per deploy.
  "feedback-deploy.yml": ["deployment_status"],
};

function workflow() {
  return readdirSync(CARTELLA)
    .filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))
    .map((f) => ({ nome: f, testo: readFileSync(join(CARTELLA, f), "utf8") }));
}

// Righe di codice senza i commenti, per non contare le spiegazioni.
function codice(testo) {
  return testo
    .split("\n")
    .map((r) => r.replace(/(^|\s)#.*$/, ""))
    .join("\n");
}

test("nessun workflow con schedule", () => {
  for (const { nome, testo } of workflow()) {
    assert.ok(!/^\s*schedule\s*:/m.test(codice(testo)), `${nome} ha un trigger schedule`);
  }
});

test("deployment_status solo nei workflow consentiti", () => {
  for (const { nome, testo } of workflow()) {
    if (!/^\s*deployment_status\s*:/m.test(codice(testo))) continue;
    assert.ok(
      CONSENTITI[nome]?.includes("deployment_status"),
      `${nome} parte a ogni deploy: serve l'ok di Lorenzo (Budget Vercel)`,
    );
  }
});

test("nessun workflow usa la produzione o le anteprime come URL di test", () => {
  for (const { nome, testo } of workflow()) {
    const c = codice(testo);
    assert.ok(!/lorenzo-de-luca\.com/.test(c), `${nome} punta a lorenzo-de-luca.com`);
    assert.ok(!/\.vercel\.app/.test(c), `${nome} punta a un'anteprima *.vercel.app`);
  }
});
