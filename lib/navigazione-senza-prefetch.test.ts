import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Ogni link sempre visibile dell'area privata, se precaricato, costa richieste
// a proxy e funzioni Vercel a ogni apertura di pagina (il sito è finito
// offline per la CPU del piano gratuito).
const FILE = [
  "components/oggi/NavGiornata.tsx",
  "components/oggi/HomeGiornata.tsx",
  "components/ui/SegmentedControl.tsx",
  "components/sidebar.tsx",
  "components/feedback/FeedbackAccessi.tsx",
  "components/ui/PageHeader.tsx",
  "app/(private)/layout.tsx",
  "app/(private)/alimentazione/page.tsx",
  "app/(private)/trading/[slug]/page.tsx",
  "components/trading/Ripasso.tsx",
  "components/trading/Glossario.tsx",
  "components/trading/ElencoLezioni.tsx",
  "components/spese/SpeseMese.tsx",
  "app/(private)/spese/importa/import-form.tsx",
  "components/allenamento/PanoramicaAllenamento.tsx",
  "components/ui/FAB.tsx",
  "components/allenamento/SchedeList.tsx",
  "components/allenamento/SessionDetailEditor.tsx",
  "components/allenamento/SessionsHistoryTable.tsx",
];

for (const file of FILE) {
  test(`${file}: nessun link con prefetch automatico`, () => {
    const sorgente = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const link = sorgente.split(/<Link(?=\s)/).slice(1);
    assert.ok(link.length > 0, "nessun <Link> trovato: aggiorna l'elenco");
    for (const pezzo of link) assert.match(pezzo.slice(0, 80), /^\s+prefetch=\{false\}/);
  });
}
