import "server-only";
import { cercaBase, leggiProdotti, scegliProdotto, type AlimentoTrovato, type RigaBase } from "./ricerca-alimenti";

// Open Food Facts chiede un User-Agent riconoscibile e al massimo 10 ricerche al minuto.
const USER_AGENT = "Radar/1.0 (https://lorenzo-de-luca.com)";
const TIMEOUT_MS = 4000;
const CAMPI = "product_name,product_name_it,brands,nutriments";
const GIORNO = 86_400;

async function chiedi(url: string): Promise<AlimentoTrovato[] | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: GIORNO },
    });
    return res.ok ? leggiProdotti(await res.json()) : null;
  } catch {
    return null; // è un aiuto: se non risponde restano le altre fonti
  }
}

// Prima la ricerca nuova di Open Food Facts, poi quella storica se non risponde.
export async function cercaProdotti(testo: string): Promise<AlimentoTrovato[]> {
  const q = encodeURIComponent(testo.trim().slice(0, 100));
  if (!q) return [];
  const nuova = await chiedi(`https://search.openfoodfacts.org/search?q=${q}&langs=it,en&page_size=20&fields=${CAMPI}`);
  if (nuova?.length) return nuova;
  return (await chiedi(`https://it.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=20&fields=${CAMPI}`)) ?? nuova ?? [];
}

let base: Promise<RigaBase[]> | null = null;
const caricaBase = () => (base ??= import("./alimenti-base.json").then((m) => m.default as RigaBase[]));

// Un alimento detto a voce che non è nel catalogo: con la marca si cerca il prodotto,
// altrimenti (o se non c'è) l'alimento generico.
export async function trovaAlimento(a: { nome: string; inglese: string; marca: string; kcal100Stimate: number | null }): Promise<AlimentoTrovato | null> {
  if (a.marca) {
    const p = scegliProdotto(await cercaProdotti(`${a.nome} ${a.marca}`), a.nome, a.marca, a.kcal100Stimate);
    if (p) return p;
  }
  return a.inglese ? cercaBase(a.inglese, await caricaBase(), a.kcal100Stimate) : null;
}
