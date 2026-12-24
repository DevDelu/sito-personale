// Buste paga (24/12/2026, richiesta di Lorenzo). Il PDF si legge nel browser e non
// viene mai caricato: qui dentro non esistono campi per IBAN, codice fiscale, nome,
// indirizzo o datore di lavoro, quindi non possono finire nel database.

export type TipoBusta = "mensile" | "tredicesima" | "aggiuntiva";

export type Voce = {
  codice: string;
  descrizione: string;
  base: number | null;
  quantita: number | null;
  unita: string | null;
  trattenuta: number | null;
  competenza: number | null;
  // Tra parentesi sul cedolino: è un valore che non entra nel netto (buoni pasto, sanità).
  figurativa: boolean;
};

export type Rateo = { residuo: number; maturato: number; goduto: number; saldo: number };

export type Assenza = { giorno: number; codice: string; ore: number };

export type Presenze = {
  mese: string; // AAAA-MM-01, di solito il mese prima della busta
  giorniLavorati: number;
  oreOrdinarie: number;
  oreStraordinarie: number;
  assenze: Assenza[];
};

export type Busta = {
  mese: string; // AAAA-MM-01
  tipo: TipoBusta;
  emessaIl: string | null;
  netto: number;
  lordo: number | null; // retribuzione mensile piena, dagli "elementi della retribuzione"
  elementi: { nome: string; importo: number }[];
  totaleCompetenze: number;
  totaleTrattenute: number;
  arrotondamento: number;
  voci: Voce[];
  ferie: Rateo | null; // giorni
  permessi: Rateo | null; // ore
  tfr: { fondo: number; rivalutazione: number; imposta: number; quotaAnno: number } | null;
  presenze: Presenze | null;
  nota: string | null;
};

// Scritta da Lorenzo su una busta.
export type NotaBusta = { id: string; mese: string; tipo: TipoBusta; testo: string };
