// Vista "Dove vanno i soldi" del mese in Spese (stile life planner): totali per
// categoria, calendario giorno per giorno, bolle impacchettate. Logica pura,
// testata in mese.test.ts.

export type MovimentoMese = {
  id: string;
  importo: number;
  data: string;
  titolo: string | null;
  descrizione: string | null;
  categoria_id: string | null;
  categoria_nome: string | null;
  categoria_colore: string | null;
};

export type CategoriaMese = { id: string; nome: string; colore: string; totale: number; n: number };

export const SENZA_CATEGORIA = "senza";

export function perCategoria(spese: MovimentoMese[]): CategoriaMese[] {
  const m = new Map<string, CategoriaMese>();
  for (const s of spese) {
    const id = s.categoria_id ?? SENZA_CATEGORIA;
    const c = m.get(id) ?? { id, nome: s.categoria_nome ?? "Senza categoria", colore: s.categoria_colore ?? "var(--cat-altro)", totale: 0, n: 0 };
    c.totale += s.importo;
    c.n++;
    m.set(id, c);
  }
  return [...m.values()].map((c) => ({ ...c, totale: Math.round(c.totale * 100) / 100 })).sort((a, b) => b.totale - a.totale);
}

// "2026-12" → primo e ultimo giorno, nome del mese, mese prima e dopo.
export function infoMese(mese: string) {
  const [a, m] = mese.split("-").map(Number);
  const giorni = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  const prima = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
  const dopo = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  const nome = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
  return { inizio: `${a}-${mm}-01`, fine: `${a}-${mm}-${String(giorni).padStart(2, "0")}`, giorni, prima, dopo, nome };
}

export function meseValido(s: string | undefined, oggi: string): string {
  const corrente = oggi.slice(0, 7);
  if (!s || !/^\d{4}-(0[1-9]|1[0-2])$/.test(s) || s > corrente || s < "2000-01") return corrente;
  return s;
}

// Calendario lunedì-domenica: celle vuote prima del primo giorno, totale di ogni
// giorno e intensità 0..1 rispetto al giorno più caro del mese.
export function calendario(mese: string, spese: MovimentoMese[], oggi: string) {
  const { inizio, giorni } = infoMese(mese);
  const tot = new Map<string, number>();
  for (const s of spese) tot.set(s.data, (tot.get(s.data) ?? 0) + s.importo);
  const max = Math.max(0, ...tot.values());
  const vuote = (new Date(`${inizio}T12:00:00Z`).getUTCDay() + 6) % 7;
  const celle = Array.from({ length: giorni }, (_, i) => {
    const data = `${mese}-${String(i + 1).padStart(2, "0")}`;
    const t = Math.round((tot.get(data) ?? 0) * 100) / 100;
    return { data, giorno: i + 1, totale: t, intensita: max > 0 ? t / max : 0, futuro: data > oggi };
  });
  const senzaSpese = celle.filter((c) => !c.futuro && c.totale === 0).length;
  return { vuote, celle, senzaSpese };
}

export type Bolla = { id: string; x: number; y: number; r: number };

// Impacchettamento semplice: dalla più grande, ogni bolla va nel punto libero
// (tangente a una già messa) più vicino al centro. Poi tutto si scala nel riquadro.
export function impacchetta(valori: { id: string; valore: number }[], larghezza: number, altezza: number, spazio = 4): Bolla[] {
  const voci = valori.filter((v) => v.valore > 0).sort((a, b) => b.valore - a.valore);
  if (!voci.length) return [];
  const messe: Bolla[] = [];
  for (const v of voci) {
    const r = Math.sqrt(v.valore);
    if (!messe.length) {
      messe.push({ id: v.id, x: 0, y: 0, r });
      continue;
    }
    let migliore: Bolla | null = null;
    for (const m of messe) {
      for (let k = 0; k < 36; k++) {
        const ang = (k / 36) * Math.PI * 2;
        const d = m.r + r + spazio;
        const x = m.x + Math.cos(ang) * d;
        const y = m.y + Math.sin(ang) * d;
        if (messe.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + spazio - 0.01)) continue;
        // A pari distanza vince la prima: con seno e coseno diversi all'ultima cifra, server e
        // telefono sceglievano posti diversi e le bolle saltavano al caricamento.
        if (!migliore || Math.hypot(x, y) < Math.hypot(migliore.x, migliore.y) - 0.01) migliore = { id: v.id, x, y, r };
      }
    }
    messe.push(migliore ?? { id: v.id, x: 0, y: 0, r });
  }
  const minX = Math.min(...messe.map((b) => b.x - b.r));
  const maxX = Math.max(...messe.map((b) => b.x + b.r));
  const minY = Math.min(...messe.map((b) => b.y - b.r));
  const maxY = Math.max(...messe.map((b) => b.y + b.r));
  const scala = Math.min(larghezza / (maxX - minX), altezza / (maxY - minY));
  const ox = (larghezza - (maxX - minX) * scala) / 2 - minX * scala;
  const oy = (altezza - (maxY - minY) * scala) / 2 - minY * scala;
  return messe.map((b) => ({ id: b.id, x: due(b.x * scala + ox), y: due(b.y * scala + oy), r: due(b.r * scala) }));
}

const due = (n: number) => Math.round(n * 100) / 100;
