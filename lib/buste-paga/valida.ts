import type { Assenza, Busta, Rateo, Voce } from "./tipi.ts";

// Ciò che arriva dal browser si ricostruisce campo per campo: un campo in più non
// passa, e un testo che somiglia a un IBAN o a un codice fiscale blocca il salvataggio.

const MESE = /^20\d\d-(0[1-9]|1[0-2])-01$/;
const GIORNO = /^20\d\d-\d{2}-\d{2}$/;
const PERSONALE = /[A-Z]{2}\d{2}[A-Z]\d{10}[0-9A-Z]{12}|[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]/i;

class NonValida extends Error {}

function n(x: unknown, max = 1_000_000): number {
  if (typeof x !== "number" || !Number.isFinite(x) || Math.abs(x) > max) throw new NonValida("numero");
  return x;
}
const nn = (x: unknown) => (x === null || x === undefined ? null : n(x));
function t(x: unknown, max: number): string {
  if (typeof x !== "string" || x.length > max || PERSONALE.test(x)) throw new NonValida("testo");
  return x;
}
function lista<T>(x: unknown, max: number, fn: (y: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(x) || x.length > max) throw new NonValida("elenco");
  return x.map((y) => {
    if (!y || typeof y !== "object") throw new NonValida("elenco");
    return fn(y as Record<string, unknown>);
  });
}
function mese(x: unknown): string {
  if (typeof x !== "string" || !MESE.test(x)) throw new NonValida("mese");
  return x;
}
function rateo(x: unknown): Rateo | null {
  if (!x) return null;
  const r = x as Record<string, unknown>;
  return { residuo: n(r.residuo), maturato: n(r.maturato), goduto: n(r.goduto), saldo: n(r.saldo) };
}

export function validaBusta(x: unknown): Busta | null {
  try {
    const b = x as Record<string, unknown>;
    const tipo = b.tipo;
    if (tipo !== "mensile" && tipo !== "tredicesima" && tipo !== "aggiuntiva") return null;
    const voci = lista<Voce>(b.voci, 120, (v) => ({
      codice: t(v.codice, 10),
      descrizione: t(v.descrizione, 120),
      base: nn(v.base),
      quantita: nn(v.quantita),
      unita: v.unita === null || v.unita === undefined ? null : t(v.unita, 20),
      trattenuta: nn(v.trattenuta),
      competenza: nn(v.competenza),
      figurativa: v.figurativa === true,
    }));
    if (!voci.length) return null;
    const p = b.presenze as Record<string, unknown> | null | undefined;
    const f = b.tfr as Record<string, unknown> | null | undefined;
    return {
      mese: mese(b.mese),
      tipo,
      emessaIl: typeof b.emessaIl === "string" && GIORNO.test(b.emessaIl) ? b.emessaIl : null,
      netto: n(b.netto),
      lordo: nn(b.lordo),
      elementi: lista(b.elementi, 20, (e) => ({ nome: t(e.nome, 40), importo: n(e.importo) })),
      totaleCompetenze: n(b.totaleCompetenze),
      totaleTrattenute: n(b.totaleTrattenute),
      arrotondamento: n(b.arrotondamento),
      voci,
      ferie: rateo(b.ferie),
      permessi: rateo(b.permessi),
      tfr: f ? { fondo: n(f.fondo), rivalutazione: n(f.rivalutazione), imposta: n(f.imposta), quotaAnno: n(f.quotaAnno) } : null,
      presenze: p
        ? {
            mese: mese(p.mese),
            giorniLavorati: n(p.giorniLavorati, 31),
            oreOrdinarie: n(p.oreOrdinarie, 744),
            oreStraordinarie: n(p.oreStraordinarie, 744),
            assenze: lista<Assenza>(p.assenze, 100, (a) => ({ giorno: n(a.giorno, 31), codice: t(a.codice, 4), ore: n(a.ore, 24) })),
          }
        : null,
      nota: typeof b.nota === "string" ? t(b.nota, 300) : null,
    };
  } catch {
    return null;
  }
}
