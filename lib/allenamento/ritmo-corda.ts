// Il ritmo della corda scelto prima di partire: vale per l'allenamento, la scheda
// resta com'è. Si ricorda sul telefono.
import { figuraDi } from "./consigli.ts";
import { blocchiDi, giriDi } from "./passi.ts";
import type { SchedaEsercizioConNome } from "./types.ts";

export const RITMI_CORDA = [
  { chiave: "ripartenza", nome: "Ripartenza", testo: "40 s sì, 50 s pausa", lavoro: 40, pausa: 50 },
  { chiave: "regime", nome: "A regime", testo: "60 s sì, 30 s pausa", lavoro: 60, pausa: 30 },
] as const;
export type RitmoCorda = (typeof RITMI_CORDA)[number]["chiave"];
const CHIAVE = "radar.workout.ritmoCorda";

const bloccoCorda = (righe: SchedaEsercizioConNome[]) =>
  blocchiDi(righe).find((b) => (giriDi(b.righe) ?? 0) > 1 && b.righe.length === 1 && figuraDi(b.righe[0].esercizio_nome) === "corda");

export const haCordaAGiri = (righe: SchedaEsercizioConNome[]): boolean => bloccoCorda(righe) !== undefined;

export function conRitmo(righe: SchedaEsercizioConNome[], ritmo: RitmoCorda): SchedaEsercizioConNome[] {
  const id = bloccoCorda(righe)?.righe[0].id;
  const r = RITMI_CORDA.find((x) => x.chiave === ritmo)!;
  return righe.map((x) => (x.id === id ? { ...x, target_tempo_sec: r.lavoro, pausa_giro_sec: r.pausa } : x));
}

export function leggiRitmo(): RitmoCorda {
  try {
    return window.localStorage.getItem(CHIAVE) === "regime" ? "regime" : "ripartenza";
  } catch {
    return "ripartenza";
  }
}
export function ricordaRitmo(r: RitmoCorda): void {
  try {
    window.localStorage.setItem(CHIAVE, r);
  } catch {
    // vale per questo allenamento
  }
}
