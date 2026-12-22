// Pasti detti a voce all'assistente e promemoria dei pasti. Logica pura,
// testata in pasto-assistente.test.ts.

export type TipoPasto = "colazione" | "pranzo" | "cena" | "spuntino";

export type VoceDetta = {
  alimento: string;
  grammi: number;
  // Stime dell'assistente per la porzione intera: valgono solo se l'alimento
  // non è nel catalogo di Lorenzo.
  kcal?: number;
  proteine?: number;
  carboidrati?: number;
  grassi?: number;
};

export type AlimentoCatalogo = {
  id: string;
  nome: string;
  kcal_100g: number;
  proteine_100g: number;
  carboidrati_100g: number;
  grassi_100g: number;
};

export type VocePasto = {
  alimento_id: string | null;
  alimento_nome: string;
  quantita_g: number;
  kcal: number;
  proteine_g: number;
  carboidrati_g: number;
  grassi_g: number;
  stimata: boolean;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Alimento del catalogo con lo stesso nome; altrimenti quello il cui nome è
// contenuto nella frase (o viceversa), preferendo il nome più lungo.
export function trovaNelCatalogo(nome: string, catalogo: AlimentoCatalogo[]): AlimentoCatalogo | null {
  const n = norm(nome);
  if (!n) return null;
  const esatto = catalogo.find((a) => norm(a.nome) === n);
  if (esatto) return esatto;
  const candidati = catalogo.filter((a) => {
    const c = norm(a.nome);
    return c.length >= 3 && (n.includes(c) || c.includes(n));
  });
  return candidati.sort((a, b) => b.nome.length - a.nome.length)[0] ?? null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const pos = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);

export function calcolaVoce(v: VoceDetta, catalogo: AlimentoCatalogo[]): VocePasto | { errore: string } {
  const nome = typeof v.alimento === "string" ? v.alimento.trim().slice(0, 120) : "";
  const grammi = Number(v.grammi);
  if (!nome) return { errore: "Manca il nome di un alimento." };
  if (!Number.isFinite(grammi) || grammi <= 0 || grammi > 5000) return { errore: `Quantità non valida per ${nome}.` };
  const a = trovaNelCatalogo(nome, catalogo);
  if (a) {
    const f = grammi / 100;
    return {
      alimento_id: a.id,
      alimento_nome: a.nome,
      quantita_g: Math.round(grammi),
      kcal: Math.round(a.kcal_100g * f),
      proteine_g: r1(a.proteine_100g * f),
      carboidrati_g: r1(a.carboidrati_100g * f),
      grassi_g: r1(a.grassi_100g * f),
      stimata: false,
    };
  }
  const kcal = pos(v.kcal);
  if (kcal === null) return { errore: `Mi servono le kcal stimate per ${nome}.` };
  return {
    alimento_id: null,
    alimento_nome: nome,
    quantita_g: Math.round(grammi),
    kcal: Math.round(kcal),
    proteine_g: r1(pos(v.proteine) ?? 0),
    carboidrati_g: r1(pos(v.carboidrati) ?? 0),
    grassi_g: r1(pos(v.grassi) ?? 0),
    stimata: true,
  };
}

export const ETICHETTA_PASTO: Record<TipoPasto, string> = {
  colazione: "Colazione",
  pranzo: "Pranzo",
  cena: "Cena",
  spuntino: "Spuntino",
};

export function riepilogoPasto(tipo: TipoPasto, data: string, voci: VocePasto[]): string {
  const tot = voci.reduce((t, v) => t + v.kcal, 0);
  const righe = voci.map((v) => `• ${v.alimento_nome} ${v.quantita_g} g — ${v.kcal} kcal${v.stimata ? " (stima)" : ""}`);
  return `🍽️ ${ETICHETTA_PASTO[tipo]}: ${tot} kcal\n${righe.join("\n")}\n📅 ${data}`;
}

// Tipo di pasto dall'ora, se Lorenzo non lo dice ("ho mangiato una mela").
export function tipoDallOra(ora: number): TipoPasto {
  if (ora < 10.5) return "colazione";
  if (ora < 12) return "spuntino";
  if (ora < 15) return "pranzo";
  if (ora < 18.5) return "spuntino";
  return "cena";
}

// --- Promemoria ---------------------------------------------------------

export type MomentoPromemoria = "colazione" | "spuntino-mattina" | "pranzo" | "spuntino-pomeriggio" | "cena";

export const MOMENTI_PROMEMORIA: {
  momento: MomentoPromemoria;
  etichetta: string;
  orario: string;
  titolo: string;
  corpo: string;
}[] = [
  { momento: "colazione", etichetta: "Colazione", orario: "8:30", titolo: "☕ Buona colazione", corpo: "Ricordati di registrare la colazione: tocca e dimmi cosa hai mangiato." },
  { momento: "spuntino-mattina", etichetta: "Spuntino di metà mattina", orario: "11:00", titolo: "🍎 Spuntino delle 11", corpo: "Hai fatto uno spuntino? Registralo in un attimo, anche a voce." },
  { momento: "pranzo", etichetta: "Pranzo", orario: "13:30", titolo: "🍝 Com'era il pranzo?", corpo: "Ricordati di registrare il pranzo: tocca e dimmi cosa hai mangiato." },
  { momento: "spuntino-pomeriggio", etichetta: "Merenda", orario: "16:00", titolo: "🍌 Merenda delle 16", corpo: "Hai fatto merenda? Registrala ora, così le calorie tornano." },
  { momento: "cena", etichetta: "Cena", orario: "20:30", titolo: "🍽️ Registra la cena", corpo: "Ricordati di registrare la cena per chiudere bene la giornata." },
];

type PastoMinimo = { tipo_pasto: string; created_at: string };

// true se il pasto di quel momento manca: gli spuntini si distinguono dall'ora
// in cui sono stati registrati (prima o dopo le 14 italiane).
export function pastoMancante(momento: MomentoPromemoria, pasti: PastoMinimo[], oraItaliaDi: (iso: string) => number): boolean {
  if (momento === "colazione" || momento === "pranzo" || momento === "cena") return !pasti.some((p) => p.tipo_pasto === momento);
  const mattina = momento === "spuntino-mattina";
  return !pasti.some((p) => p.tipo_pasto === "spuntino" && (oraItaliaDi(p.created_at) < 14) === mattina);
}
