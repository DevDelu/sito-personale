import "server-only";
import { getCompleanni } from "@/lib/avvisi/queries";
import { compleanniNelPeriodo, unisciCompleanni } from "./compleanni-calendario";
import { spostaGiorno } from "./giorni-interi";
import { getEventiRange } from "./queries";
import type { Evento } from "./types";

// Eventi più compleanni tra due date (la seconda esclusa). Un giorno di margine
// per parte: gli orari sono in UTC, il calendario ragiona in ora italiana.
export async function getEventiCalendario(da: string, a: string): Promise<Evento[]> {
  const [eventi, { compleanni }] = await Promise.all([
    getEventiRange(`${spostaGiorno(da, -1)}T00:00:00.000Z`, `${spostaGiorno(a, 1)}T00:00:00.000Z`),
    getCompleanni().catch(() => ({ compleanni: [] })),
  ]);
  return unisciCompleanni(eventi, compleanniNelPeriodo(compleanni, da, a));
}
