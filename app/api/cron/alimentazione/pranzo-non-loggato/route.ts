import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { gestisciPromemoriaPasto } from "@/lib/alimentazione/promemoria";

// Promemoria del pranzo (~13:30 Italia in inverno, vercel.json). Testo e regole
// comuni a tutti i pasti in lib/alimentazione/promemoria.ts.
export async function GET(request: Request) {
  return rifiutaSeNonCron(request) ?? gestisciPromemoriaPasto(request, "pranzo");
}
