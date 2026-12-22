import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { gestisciPromemoriaPasto } from "@/lib/alimentazione/promemoria";

// Promemoria della cena (~20:30 Italia in inverno, vercel.json).
export async function GET(request: Request) {
  return rifiutaSeNonCron(request) ?? gestisciPromemoriaPasto(request, "cena");
}
