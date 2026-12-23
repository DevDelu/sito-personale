// Ricerca di un alimento fuori dal catalogo di Lorenzo. Pura, testata: le chiamate di
// rete e il file dei dati stanno in fonti-alimenti.ts.
// - generici: USDA SR Legacy (pubblico dominio), nomi in inglese ("Rice, white, cooked");
// - prodotti di marca: Open Food Facts (ODbL), nomi come sull'etichetta.

export type AlimentoTrovato = {
  nome: string;
  kcal_100g: number;
  proteine_100g: number;
  carboidrati_100g: number;
  grassi_100g: number;
  fonte: "usda" | "off";
};

export type RigaBase = [nome: string, kcal: number, proteine: number, carboidrati: number, grassi: number];

export const normalizza = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Singolare inglese alla buona: "apples" e "apple" sono la stessa parola.
const radice = (p: string) => (p.length > 3 ? p.replace(/ies$/, "y").replace(/oes$/, "o").replace(/([^s])s$/, "$1") : p);
const parole = (s: string) => normalizza(s).split(" ").filter((p) => p.length > 1).map(radice);

// Stime dell'assistente e dato trovato devono raccontare lo stesso alimento: se le kcal
// distano troppo si è pescato quello sbagliato (il riso crudo invece del cotto).
export function plausibile(trovate: number, stimate: number | null): boolean {
  if (stimate === null || stimate <= 0) return true;
  if (Math.abs(trovate - stimate) <= 25) return true;
  const rapporto = trovate / stimate;
  return rapporto >= 0.6 && rapporto <= 1.65;
}

// Tutte le parole cercate devono esserci; a parità vince il nome che comincia con
// l'alimento, poi quello più vicino alla stima, poi il più corto (il meno specifico).
export function cercaBase(inglese: string, righe: RigaBase[], kcalStimate: number | null): AlimentoTrovato | null {
  const cercate = [...new Set(parole(inglese))];
  if (!cercate.length) return null;
  let migliore: { riga: RigaBase; punti: number } | null = null;
  for (const riga of righe) {
    const nel = parole(riga[0]);
    if (!cercate.every((p) => nel.includes(p)) || !plausibile(riga[1], kcalStimate)) continue;
    const distanza = kcalStimate ? Math.abs(riga[1] - kcalStimate) / Math.max(kcalStimate, 30) : 0;
    const punti = (nel[0] === cercate[0] ? 3 : 0) - distanza * 3 - (nel.length - cercate.length) * 0.25;
    if (!migliore || punti > migliore.punti) migliore = { riga, punti };
  }
  if (!migliore) return null;
  const [nome, kcal, p, c, g] = migliore.riga;
  return { nome, kcal_100g: kcal, proteine_100g: p, carboidrati_100g: c, grassi_100g: g, fonte: "usda" };
}

type ProdottoGrezzo = { product_name?: unknown; product_name_it?: unknown; brands?: unknown; nutriments?: Record<string, unknown> };
const numero = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
};

// Risposta di Open Food Facts (ricerca nuova: `hits`, vecchia: `products`) → prodotti
// con le kcal. I dati li scrivono gli utenti: quelli impossibili si scartano.
export function leggiProdotti(json: unknown): AlimentoTrovato[] {
  const j = (json && typeof json === "object" ? json : {}) as { hits?: unknown; products?: unknown };
  const lista = (Array.isArray(j.hits) ? j.hits : Array.isArray(j.products) ? j.products : []) as ProdottoGrezzo[];
  const trovati: AlimentoTrovato[] = [];
  const visti = new Set<string>();
  for (const p of lista) {
    const n = p?.nutriments ?? {};
    const kcal = numero(n["energy-kcal_100g"]);
    const nome = [p?.product_name_it, p?.product_name].find((x): x is string => typeof x === "string" && x.trim().length > 1)?.trim();
    if (!nome || kcal === null || kcal > 900) continue;
    const [pro, car, gra] = [numero(n["proteins_100g"]) ?? 0, numero(n["carbohydrates_100g"]) ?? 0, numero(n["fat_100g"]) ?? 0];
    if (pro + car + gra > 105) continue;
    const marca = (Array.isArray(p.brands) ? p.brands[0] : typeof p.brands === "string" ? p.brands.split(",")[0] : "") as string;
    const completo = (marca && !normalizza(nome).includes(normalizza(marca)) ? `${nome} (${marca.trim()})` : nome).slice(0, 120);
    if (visti.has(normalizza(completo))) continue;
    visti.add(normalizza(completo));
    const r1 = (x: number) => Math.round(x * 10) / 10;
    trovati.push({ nome: completo, kcal_100g: r1(kcal), proteine_100g: r1(pro), carboidrati_100g: r1(car), grassi_100g: r1(gra), fonte: "off" });
  }
  return trovati;
}

// Tra i prodotti trovati, il primo che contiene la marca, almeno una parola del nome
// e kcal credibili. L'ordine è quello di Open Food Facts (i più pertinenti prima).
export function scegliProdotto(prodotti: AlimentoTrovato[], nome: string, marca: string, kcalStimate: number | null): AlimentoTrovato | null {
  const m = normalizza(marca);
  const cercate = normalizza(nome).split(" ").filter((p) => p.length > 2 && !m.split(" ").includes(p));
  const buoni = prodotti.filter((p) => {
    const n = normalizza(p.nome);
    return n.includes(m) && (!cercate.length || cercate.some((c) => n.includes(c))) && plausibile(p.kcal_100g, kcalStimate);
  });
  const quante = (p: AlimentoTrovato) => cercate.filter((c) => normalizza(p.nome).includes(c)).length;
  return buoni.sort((a, b) => quante(b) - quante(a))[0] ?? null;
}
