import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { gestisciPromemoriaPasto } from "@/lib/alimentazione/promemoria";

// Promemoria "spuntino-pomeriggio" (orario in vercel.json, testi in lib/alimentazione/pasto-assistente.ts).
export async function GET(request: Request) {
  return rifiutaSeNonCron(request) ?? gestisciPromemoriaPasto(request, "spuntino-pomeriggio");
}
