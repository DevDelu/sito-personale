// Bollette e abbonamenti attesi (/spese/attesi): logica pura, testata in
// attesi.test.ts. Lorenzo dice cosa aspetta (testo da cercare, importo,
// cadenza, una scadenza di riferimento); qui si calcola lo stato del periodo
// corrente confrontando con i movimenti già caricati. Nessun cron: tutto si
// calcola all'apertura della pagina.

import { aggiungiMesi, normalizzaTitolo, type Ricorrente } from "./ricorrenti.ts";

export type CadenzaAttesa = "mensile" | "bimestrale" | "trimestrale" | "semestrale" | "annuale";

export const MESI_CADENZA: Record<CadenzaAttesa, number> = {
  mensile: 1,
  bimestrale: 2,
  trimestrale: 3,
  semestrale: 6,
  annuale: 12,
};

export const ETICHETTA_CADENZA: Record<CadenzaAttesa, string> = {
  mensile: "Ogni mese",
  bimestrale: "Ogni 2 mesi",
  trimestrale: "Ogni 3 mesi",
  semestrale: "Ogni 6 mesi",
  annuale: "Ogni anno",
};

export type PagamentoAtteso = {
  id: string;
  nome: string;
  contiene: string;
  importo: number;
  tolleranza_pct: number;
  cadenza: CadenzaAttesa;
  prima_scadenza: string;
  attivo: boolean;
};

export type MovimentoPerAttesi = { id: string; titolo: string | null; descrizione: string | null; importo: number; data: string };

export type StatoAttesa =
  | { stato: "pagato"; scadenza: string; prossima: string; movimento: MovimentoPerAttesi; diversoDi: number | null }
  | { stato: "in-arrivo"; scadenza: string; giorni: number }
  | { stato: "in-ritardo"; scadenza: string; giorni: number };

function giorni(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
}

// Giorni di anticipo con cui una scadenza diventa "il periodo corrente":
// una bolletta che scade tra 5 giorni è già quella da guardare.
const ANTICIPO = 7;
// Giorni dopo la scadenza prima di dire "in ritardo" (gli addebiti slittano).
const GRAZIA = 3;

// Scadenza del periodo corrente: l'ultima della serie che cade entro
// oggi + ANTICIPO. Prima della prima scadenza vale la prima.
export function scadenzaCorrente(a: Pick<PagamentoAtteso, "cadenza" | "prima_scadenza">, oggi: string): string {
  const passo = MESI_CADENZA[a.cadenza];
  const limite = giorni(oggi) + ANTICIPO;
  if (giorni(a.prima_scadenza) > limite) return a.prima_scadenza;
  // Salto diretto vicino alla risposta, poi aggiustamento: niente cicli lunghi.
  const [ya, ma] = a.prima_scadenza.split("-").map(Number);
  const [yo, mo] = oggi.split("-").map(Number);
  let k = Math.max(0, Math.floor(((yo - ya) * 12 + (mo - ma)) / passo) - 1);
  while (giorni(aggiungiMesi(a.prima_scadenza, (k + 1) * passo)) <= limite) k++;
  return aggiungiMesi(a.prima_scadenza, k * passo);
}

export function corrisponde(m: MovimentoPerAttesi, contiene: string): boolean {
  const ago = contiene.trim().toLowerCase();
  if (!ago) return false;
  return [m.titolo, m.descrizione].some((t) => t?.toLowerCase().includes(ago));
}

// Un pagamento vale per la scadenza se cade da metà periodo prima a metà
// periodo dopo (al massimo 20 giorni prima e 45 dopo): una bolletta annuale
// pagata con due settimane d'anticipo conta, quella dell'anno scorso no.
function finestra(scadenza: string, cadenza: CadenzaAttesa): [number, number] {
  const meta = (MESI_CADENZA[cadenza] * 30) / 2;
  const s = giorni(scadenza);
  return [s - Math.min(20, meta), s + Math.min(45, meta)];
}

export function statoAttesa(a: PagamentoAtteso, movimenti: MovimentoPerAttesi[], oggi: string): StatoAttesa {
  const scadenza = scadenzaCorrente(a, oggi);
  const [da, a_] = finestra(scadenza, a.cadenza);
  const trovati = movimenti
    .filter((m) => corrisponde(m, a.contiene) && giorni(m.data) >= da && giorni(m.data) <= a_)
    .sort((x, y) => Math.abs(giorni(x.data) - giorni(scadenza)) - Math.abs(giorni(y.data) - giorni(scadenza)));
  const oggiG = giorni(oggi);
  if (trovati.length) {
    const m = trovati[0];
    const scarto = Math.abs(m.importo - a.importo) / a.importo;
    return {
      stato: "pagato",
      scadenza,
      prossima: aggiungiMesi(scadenza, MESI_CADENZA[a.cadenza]),
      movimento: m,
      diversoDi: scarto * 100 > a.tolleranza_pct ? Math.round((m.importo - a.importo) * 100) / 100 : null,
    };
  }
  const delta = giorni(scadenza) - oggiG;
  if (delta < -GRAZIA) return { stato: "in-ritardo", scadenza, giorni: -delta };
  return { stato: "in-arrivo", scadenza, giorni: Math.max(0, delta) };
}

// Costo mensile medio di tutte le attese attive.
export function costoMensile(attesi: PagamentoAtteso[]): number {
  const tot = attesi.filter((a) => a.attivo).reduce((s, a) => s + a.importo / MESI_CADENZA[a.cadenza], 0);
  return Math.round(tot * 100) / 100;
}

// Suggerimenti dalle uscite ricorrenti già trovate in /spese: solo mensili e
// annuali e solo se nessuna attesa cerca già quel titolo.
export function suggerimenti(ricorrenti: Ricorrente[], attesi: PagamentoAtteso[]) {
  return ricorrenti
    .filter((r) => r.cadenza !== "settimanale")
    .filter((r) => !attesi.some((a) => normalizzaTitolo(r.titolo).includes(a.contiene.trim().toLowerCase())))
    .map((r) => ({
      nome: r.titolo,
      contiene: normalizzaTitolo(r.titolo).slice(0, 100),
      importo: r.importoTipico,
      cadenza: (r.cadenza === "annuale" ? "annuale" : "mensile") as CadenzaAttesa,
      prossima: r.prossimaData,
    }));
}
