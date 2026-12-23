import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { titoloPulito } from "@/lib/spese/ricorrenti";
import { nomePronunciabile } from "./vocabolario";

const DURATA_MS = 60 * 60 * 1000;
const GIORNI = 120;
let memoria: { nomi: string[]; scade: number } | null = null;

// Cibi, categorie e negozi più frequenti, alternati così che il taglio finale
// lasci un po' di tutto. Se la lettura fallisce si trascrive senza: mai bloccare.
export async function nomiDiLorenzo(): Promise<string[]> {
  if (memoria && memoria.scade > Date.now()) return memoria.nomi;
  try {
    const admin = createAdminClient();
    const dal = new Date(Date.now() - GIORNI * 86_400_000).toISOString().slice(0, 10);
    const [spese, categorie, alimenti] = await Promise.all([
      admin.from("spese").select("titolo").gte("data", dal).order("data", { ascending: false }).limit(500),
      admin.from("categorie").select("nome"),
      admin.from("alimenti").select("nome").limit(60),
    ]);
    const errore = spese.error ?? categorie.error ?? alimenti.error;
    if (errore) throw new Error(errore.message);
    const conta = new Map<string, number>();
    for (const s of spese.data ?? []) {
      const n = nomePronunciabile(titoloPulito(String(s.titolo ?? "")));
      if (n) conta.set(n, (conta.get(n) ?? 0) + 1);
    }
    const liste = [
      [...conta].sort((a, b) => b[1] - a[1]).map(([n]) => n),
      (alimenti.data ?? []).map((a) => String(a.nome)),
      (categorie.data ?? []).map((c) => String(c.nome)),
    ];
    const nomi: string[] = [];
    for (let i = 0; i < Math.max(...liste.map((l) => l.length)); i++) {
      for (const l of liste) if (l[i]) nomi.push(l[i]);
    }
    memoria = { nomi, scade: Date.now() + DURATA_MS };
    return nomi;
  } catch (e) {
    console.error("[assistente] vocabolario", (e as Error).message);
    return [];
  }
}
