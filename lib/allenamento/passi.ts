// Dalla scheda alla sequenza di passi dell'allenamento guidato. Puro, testato.
// Un blocco con `giri` è un circuito (tutti gli esercizi, pausa, da capo). Senza
// `giri` valgono le regole di prima: due righe = superserie alternata, `circuito` =
// round a tempo, il resto serie una dopo l'altra con il riposo della riga.
import type { SchedaEsercizioConNome } from "./types.ts";

export type PassoEsercizio = {
  tipo: "tempo" | "rip";
  riga: SchedaEsercizioConNome;
  blocco: string;
  giro: number;
  giri: number;
  lato: "sinistro" | "destro" | null;
  sec: number;
};
export type PassoRiposo = { tipo: "riposo"; blocco: string; giro: number; giri: number; sec: number; cambio: boolean };
export type Passo = PassoEsercizio | PassoRiposo;

const CAMBIO_BLOCCO_SEC = 45;
const PREPARAZIONE_SEC = 5;

export const aTempo = (r: SchedaEsercizioConNome): boolean =>
  r.tipo_riga !== "normale" || (r.target_tempo_sec != null && r.target_rip_min == null && r.target_rip_max == null);

export function blocchiDi(righe: SchedaEsercizioConNome[]): { nome: string; righe: SchedaEsercizioConNome[] }[] {
  const mappa = new Map<string, SchedaEsercizioConNome[]>();
  for (const r of [...righe].sort((a, b) => a.ordine - b.ordine)) mappa.set(r.blocco, [...(mappa.get(r.blocco) ?? []), r]);
  return [...mappa].map(([nome, rr]) => ({ nome, righe: rr }));
}

export const giriDi = (righe: SchedaEsercizioConNome[]): number | null => {
  const g = righe.map((r) => r.giri ?? 0);
  return Math.max(0, ...g) || null;
};
export const pausaGiroDi = (righe: SchedaEsercizioConNome[]): number => Math.max(0, ...righe.map((r) => r.pausa_giro_sec ?? 0));

function esercizio(r: SchedaEsercizioConNome, giro: number, giri: number): PassoEsercizio[] {
  const base = { riga: r, blocco: r.blocco, giro, giri };
  if (!aTempo(r)) return [{ ...base, tipo: "rip", lato: null, sec: 0 }];
  const sec = (r.tipo_riga === "circuito" ? r.lavoro_sec : r.target_tempo_sec) ?? 30;
  return (r.per_lato ? (["sinistro", "destro"] as const) : [null]).map((lato) => ({ ...base, tipo: "tempo", lato, sec }));
}

export function creaPassi(righe: SchedaEsercizioConNome[]): Passo[] {
  const passi: Passo[] = [];
  const riposo = (r: Omit<PassoRiposo, "tipo">) => {
    if (r.sec <= 0) return;
    const prima = passi.at(-1);
    if (prima?.tipo === "riposo") prima.sec = Math.max(prima.sec, r.sec);
    else passi.push({ tipo: "riposo", ...r });
  };
  const blocchi = blocchiDi(righe);
  blocchi.forEach((b, i) => {
    const giri = giriDi(b.righe);
    if (giri) {
      for (let g = 1; g <= giri; g++) {
        for (const r of b.righe) passi.push(...esercizio(r, g, giri));
        if (g < giri) riposo({ blocco: b.nome, giro: g, giri, sec: pausaGiroDi(b.righe), cambio: false });
      }
      if (giri > 1 && i < blocchi.length - 1) riposo({ blocco: b.nome, giro: giri, giri, sec: CAMBIO_BLOCCO_SEC, cambio: true });
      return;
    }
    const serie = (r: SchedaEsercizioConNome, n: number) => {
      const giriRiga = (r.tipo_riga === "circuito" ? r.rounds : r.tipo_riga === "stretching" ? 1 : r.target_serie) ?? 1;
      if (n > giriRiga) return;
      passi.push(...esercizio(r, n, giriRiga));
      const sec = r.tipo_riga === "circuito" ? (n < giriRiga ? (r.pausa_sec ?? 0) : 0) : (r.riposo_sec ?? 0);
      riposo({ blocco: b.nome, giro: n, giri: giriRiga, sec, cambio: false });
    };
    const quante = (r: SchedaEsercizioConNome) => (r.tipo_riga === "circuito" ? r.rounds : r.tipo_riga === "stretching" ? 1 : r.target_serie) ?? 1;
    if (b.righe.length === 2 && b.righe.every((r) => r.tipo_riga === "normale")) {
      for (let n = 1; n <= Math.max(...b.righe.map(quante)); n++) for (const r of b.righe) serie(r, n);
    } else {
      for (const r of b.righe) for (let n = 1; n <= quante(r); n++) serie(r, n);
    }
  });
  while (passi.at(-1)?.tipo === "riposo") passi.pop();
  return passi;
}

/** Il primo passo non ancora registrato: si riparte da lì dopo un ricaricamento. */
export function passoDaRiprendere(passi: Passo[], serie: { scheda_esercizio_id: string }[]): number {
  const restano = new Map<string, number>();
  for (const s of serie) restano.set(s.scheda_esercizio_id, (restano.get(s.scheda_esercizio_id) ?? 0) + 1);
  const i = passi.findIndex((p) => {
    if (p.tipo === "riposo") return false;
    const n = restano.get(p.riga.id) ?? 0;
    restano.set(p.riga.id, n - 1);
    return n <= 0;
  });
  return i === -1 ? passi.length : i;
}

/** Durata stimata in minuti, con i cambi di esercizio. */
export function durataMinuti(righe: SchedaEsercizioConNome[]): number {
  const sec = creaPassi(righe).reduce((t, p) => {
    if (p.tipo === "riposo") return t + p.sec;
    if (p.tipo === "tempo") return t + p.sec + PREPARAZIONE_SEC;
    return t + (p.riga.target_rip_max ?? 10) * 3.2 * (p.riga.per_lato ? 2 : 1) + 14;
  }, 0);
  return Math.max(1, Math.round(sec / 60));
}

export function obiettivo(r: SchedaEsercizioConNome): string {
  const lato = r.per_lato ? " per lato" : "";
  if (aTempo(r)) return `${(r.tipo_riga === "circuito" ? r.lavoro_sec : r.target_tempo_sec) ?? 30} secondi${lato}`;
  const { target_rip_min: a, target_rip_max: b } = r;
  if (a == null && b == null) return "più ripetizioni che puoi";
  return `${a == null || b == null || a === b ? (b ?? a) : `${a}-${b}`} ripetizioni${lato}`;
}
