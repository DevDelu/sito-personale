// Ciambella delle categorie in Spese: angoli delle fette e fetta sotto il dito.
// Pura, testata in torta.test.ts. Angoli in frazioni di giro (0..1) dall'alto, in senso orario.

export type Fetta = { nome: string; da: number; a: number; quota: number };

// Sotto questa quota una fetta non si vedrebbe né si toccherebbe.
const QUOTA_MINIMA = 0.015;

export function fette(voci: { nome: string; totale: number }[]): Fetta[] {
  const valide = voci.filter((v) => v.totale > 0);
  const totale = valide.reduce((t, v) => t + v.totale, 0);
  if (!totale) return [];
  const larghezze = valide.map((v) => Math.max(QUOTA_MINIMA, v.totale / totale));
  const somma = larghezze.reduce((t, x) => t + x, 0);
  let da = 0;
  return valide.map((v, i) => {
    const a = da + larghezze[i] / somma;
    const f = { nome: v.nome, da, a, quota: v.totale / totale };
    da = a;
    return f;
  });
}

// x, y rispetto al centro, in unità del raggio esterno (1 = bordo). null = buco o fuori.
export function fettaIn(x: number, y: number, elenco: Fetta[], interno = 0.5, esterno = 1.12): string | null {
  const r = Math.hypot(x, y);
  if (r < interno || r > esterno) return null;
  const giro = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  return (elenco.find((f) => giro >= f.da && giro < f.a) ?? elenco.at(-1))?.nome ?? null;
}

export const percento = (parte: number, tutto: number): string =>
  tutto > 0 ? `${((parte / tutto) * 100).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "—";
