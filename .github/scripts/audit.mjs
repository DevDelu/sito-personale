// npm audit in CI: blocca la PR se una dipendenza di produzione ha una
// vulnerabilità alta o critica. Le eccezioni stanno in ECCEZIONI con il motivo
// per cui qui non è sfruttabile; si tolgono appena esiste un aggiornamento.
import { execFileSync } from "node:child_process";

export const ECCEZIONI = {
  // unzipper (via exceljs): Zip Slip, scrittura di file fuori cartella durante
  // l'estrazione su disco. Radar legge gli Excel solo in memoria (load da
  // buffer) e non estrae mai archivi su disco. La "correzione" di npm è un
  // downgrade di exceljs alla 1.7.0.
  "GHSA-2756-j7rr-9464": "exceljs legge in memoria, nessuna estrazione su disco",
};

export function bloccanti(report, eccezioni = ECCEZIONI) {
  const trovati = [];
  for (const [nome, v] of Object.entries(report.vulnerabilities ?? {})) {
    for (const via of v.via ?? []) {
      if (typeof via !== "object") continue;
      if (via.severity !== "high" && via.severity !== "critical") continue;
      const id = String(via.url ?? "").split("/").pop();
      if (id in eccezioni) continue;
      trovati.push(`${nome}: ${via.title} (${via.severity}, ${via.url})`);
    }
  }
  return trovati;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let uscita;
  try {
    uscita = execFileSync("npm", ["audit", "--omit=dev", "--json"], { encoding: "utf8" });
  } catch (e) {
    uscita = e.stdout; // npm audit esce con codice 1 se trova qualcosa
  }
  const problemi = bloccanti(JSON.parse(uscita));
  if (problemi.length) {
    console.error("Vulnerabilità alte o critiche nelle dipendenze di produzione:\n" + problemi.join("\n"));
    process.exit(1);
  }
  console.log("npm audit: nessuna vulnerabilità alta o critica (eccezioni motivate in .github/scripts/audit.mjs).");
}
