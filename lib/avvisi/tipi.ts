// Impostazioni degli avvisi (tabella avvisi_impostazioni, migration 044).

export const ANTICIPI = [
  { minuti: 15, etichetta: "15 minuti prima" },
  { minuti: 30, etichetta: "30 minuti prima" },
  { minuti: 60, etichetta: "1 ora prima" },
  { minuti: 1440, etichetta: "Il giorno prima" },
] as const;
export const SOGLIE = [3, 5, 8, 10] as const;

export const AVVISI = [
  { chiave: "eventi", etichetta: "Prima degli eventi", nota: "Solo quelli con un orario" },
  { chiave: "compleanni", etichetta: "Compleanni", nota: "Il giorno prima e il giorno stesso, alle 9" },
  { chiave: "peso", etichetta: "Pesata del mese", nota: "Il primo del mese; se la salti, anche il 3 e il 7" },
  { chiave: "prezzi", etichetta: "Movimenti forti", nota: "Investimenti, alle 17:45 e alle 22:15" },
  { chiave: "spese_insolite", etichetta: "Spese insolite", nota: "Dopo un caricamento, se qualcosa è fuori dal solito" },
  { chiave: "budget", etichetta: "Budget quasi finito", nota: "All'80% e quando lo superi" },
  { chiave: "consiglio", etichetta: "Consiglio della settimana", nota: "La domenica alle 19, dai tuoi dati" },
] as const;
export type ChiaveAvviso = (typeof AVVISI)[number]["chiave"];

export type ImpostazioniAvvisi = Record<ChiaveAvviso, boolean> & { anticipo_min: number; soglia_pct: number };

export const IMPOSTAZIONI_BASE: ImpostazioniAvvisi = {
  eventi: true,
  compleanni: true,
  peso: true,
  prezzi: true,
  spese_insolite: true,
  budget: true,
  consiglio: true,
  anticipo_min: 30,
  soglia_pct: 5,
};

export type Messaggio = { title: string; body: string };
