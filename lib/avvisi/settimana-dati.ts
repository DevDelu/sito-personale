import "server-only";
import { getEventiRange } from "@/lib/agenda/queries";
import { eventiDiOggi } from "@/lib/agenda/digest";
import { compleanniNelPeriodo, eCompleanno, unisciCompleanni } from "@/lib/agenda/compleanni-calendario";
import { getPastiTraDate, getPesoCorporeo, getRiepilogoTdee, sommaMacro } from "@/lib/alimentazione/queries";
import { getSessioni } from "@/lib/allenamento/queries";
import { getPortfolioHistoryByAsset, getPosizioniCorrenti, getTransazioni } from "@/lib/investimenti/queries";
import { giorniPrimaISO } from "@/lib/cron/data-italia";
import { ritmoBudget } from "@/lib/spese/budget";
import { getBudgetMensile, getOverviewData, getTotaliPeriodo, getUltimoInserimentoImport } from "@/lib/spese/queries";
import { giorniDalCaricamento } from "@/lib/spese/ultimo-import";
import { createAdminClient } from "@/lib/supabase/admin";
import { ordinaPerVicinanza } from "./compleanni";
import { getCompleanni } from "./queries";
import type { DatiSettimana } from "./settimana";

const SETTIMANE_MEDIA = 8;
const FUSO = "Europe/Rome";

async function spese(da: string, a: string): Promise<DatiSettimana["spese"]> {
  const primaDa = giorniPrimaISO(da, 7 * SETTIMANE_MEDIA);
  const [tutto, budget, ultimo, mese] = await Promise.all([
    getOverviewData(primaDa, a),
    getBudgetMensile().catch(() => ({ importo: null })),
    getUltimoInserimentoImport().catch(() => null),
    getTotaliPeriodo(`${a.slice(0, 8)}01`, a),
  ]);
  const adesso = tutto.spese.filter((s) => s.data >= da);
  const prima = tutto.spese.filter((s) => s.data < da);
  // Chi ha iniziato da poco non ha otto settimane: si divide per quelle vere.
  const piuVecchia = prima.reduce((m, s) => (s.data < m ? s.data : m), da);
  const settimane = Math.max(1, Math.round((Date.parse(da) - Date.parse(piuVecchia)) / (7 * 86_400_000)));
  const somma = (righe: typeof tutto.spese) => righe.reduce((t, s) => t + s.importo, 0);
  const perCategoria = (righe: typeof tutto.spese) => {
    const m = new Map<string, number>();
    for (const s of righe) m.set(s.categoria_nome ?? "Senza categoria", (m.get(s.categoria_nome ?? "Senza categoria") ?? 0) + s.importo);
    return m;
  };
  const medie = perCategoria(prima);
  const alta = [...adesso].sort((x, y) => y.importo - x.importo)[0];
  const ritmo = budget.importo ? ritmoBudget(budget.importo, mese.uscite, a) : null;
  return {
    totale: somma(adesso),
    entrate: tutto.depositi.filter((x) => x.data >= da).reduce((t, x) => t + x.importo, 0),
    mediaSettimane: somma(prima) / settimane,
    categorie: [...perCategoria(adesso)].map(([nome, settimana]) => ({ nome, settimana, media: (medie.get(nome) ?? 0) / settimane })),
    piuAlta: alta ? { titolo: alta.titolo || alta.descrizione || "Movimento", importo: alta.importo, data: alta.data } : null,
    giorniDalCaricamento: ultimo ? giorniDalCaricamento(ultimo) : null,
    budget: ritmo && { residuo: ritmo.residuo, perGiorno: ritmo.perGiorno, scarto: ritmo.scarto },
  };
}

async function investimenti(da: string, a: string): Promise<DatiSettimana["investimenti"]> {
  const partenza = giorniPrimaISO(da, 1);
  const [storico, posizioni, transazioni, prezzi] = await Promise.all([
    getPortfolioHistoryByAsset(partenza, a),
    getPosizioniCorrenti(),
    getTransazioni(),
    createAdminClient().from("prezzi_storico").select("asset_id, data, prezzo").gte("data", giorniPrimaISO(da, 8)).lte("data", a).order("data"),
  ]);
  const inizio = storico.punti[0];
  const fine = storico.punti.at(-1);
  if (!fine) return null;
  // Movimento senza prezzo annotato: vale l'ultimo prezzo noto del titolo.
  const attuale = new Map(posizioni.map((p) => [p.asset.id, p.prezzoAttuale ?? 0]));
  const versato = transazioni
    .filter((t) => t.data > partenza && t.data <= a)
    .reduce((s, t) => s + (t.tipo === "buy" ? 1 : -1) * t.quantita * (t.prezzo_unitario ?? attuale.get(t.asset_id) ?? 0), 0);
  const primo = inizio && inizio.data <= da ? inizio.totale : 0;
  const mercato = fine.totale - primo - versato;
  // Variazione di ogni titolo: ultimo prezzo contro l'ultimo della settimana prima.
  const variazioni = posizioni
    .filter((p) => p.quantitaValore > 0)
    .flatMap((p) => {
      const suoi = (prezzi.data ?? []).filter((x) => x.asset_id === p.asset.id);
      const prima = suoi.filter((x) => x.data <= partenza).at(-1);
      const dopo = suoi.filter((x) => x.data > partenza).at(-1);
      return prima && dopo && Number(prima.prezzo) > 0 ? [{ nome: p.asset.nome, pct: (Number(dopo.prezzo) / Number(prima.prezzo) - 1) * 100 }] : [];
    })
    .sort((x, y) => y.pct - x.pct);
  return {
    valore: fine.totale,
    mercato,
    mercatoPct: primo > 0 ? (mercato / primo) * 100 : null,
    versato: Math.abs(versato) < 1 ? 0 : versato,
    migliore: variazioni[0] ?? null,
    peggiore: variazioni.length > 1 ? variazioni[variazioni.length - 1] : null,
  };
}

async function allenamenti(da: string, a: string): Promise<DatiSettimana["allenamenti"]> {
  const tutte = await getSessioni();
  const prima = tutte.filter((s) => s.data < da && s.data >= giorniPrimaISO(da, 28));
  return {
    sessioni: tutte.filter((s) => s.data >= da && s.data <= a).map((s) => ({ data: s.data, durata: s.durata_min })).reverse(),
    mediaSettimane: prima.length / 4,
  };
}

async function alimentazione(da: string, a: string): Promise<DatiSettimana["alimentazione"]> {
  const [pasti, tdee, pesi] = await Promise.all([getPastiTraDate(da, a), getRiepilogoTdee(), getPesoCorporeo()]);
  const giorni = new Set(pasti.map((p) => p.data)).size;
  const macro = sommaMacro(pasti);
  const ordinati = pesi.filter((p) => p.data <= a).sort((x, y) => y.data.localeCompare(x.data));
  const inSettimana = ordinati[0] && ordinati[0].data >= da;
  return {
    giorniSegnati: giorni,
    kcalMedia: giorni ? macro.kcal / giorni : 0,
    proteineMedia: giorni ? macro.proteine_g / giorni : 0,
    target: tdee.ok ? tdee.targetKcal : null,
    peso: inSettimana ? { kg: ordinati[0].peso_kg, differenza: ordinati[1] ? ordinati[0].peso_kg - ordinati[1].peso_kg : null } : null,
  };
}

async function agenda(da: string, a: string): Promise<DatiSettimana["agenda"]> {
  const [righe, { compleanni }] = await Promise.all([
    getEventiRange(`${giorniPrimaISO(da, 1)}T00:00:00.000Z`, `${giorniPrimaISO(a, -9)}T00:00:00.000Z`),
    getCompleanni(),
  ]);
  // I compleanni hanno le loro righe: qui si tolgono solo i doppioni di Google.
  const nomi = compleanniNelPeriodo(compleanni, da, giorniPrimaISO(a, -9));
  const eventi = unisciCompleanni(righe, nomi).filter((e) => !eCompleanno(e.id));
  const giorno = (d: string) => new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const ora = new Intl.DateTimeFormat("it-IT", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const visti = new Set<string>();
  const prossimi: { titolo: string; quando: string }[] = [];
  for (let n = 1; n <= 7; n++) {
    const data = giorniPrimaISO(a, -n);
    for (const e of eventiDiOggi(eventi, data)) {
      if (visti.has(e.id)) continue;
      visti.add(e.id);
      prossimi.push({ titolo: e.titolo, quando: `${giorno(data)}${e.tutto_il_giorno ? "" : `, ${ora.format(new Date(e.data_inizio))}`}` });
    }
  }
  const passati = new Set<string>();
  for (let n = 0; n < 7; n++) for (const e of eventiDiOggi(eventi, giorniPrimaISO(a, n))) passati.add(e.id);
  return {
    passati: passati.size,
    prossimi,
    compleanni: ordinaPerVicinanza(compleanni, a).filter((c) => c.mancano >= 1 && c.mancano <= 31).map((c) => ({ nome: c.nome, mancano: c.mancano, data: c.data })),
  };
}

// Dal lunedì alla domenica `oggi`. Ogni parte che fallisce resta fuori, le altre no.
export async function raccogliSettimana(oggi: string): Promise<DatiSettimana> {
  const da = giorniPrimaISO(oggi, 6);
  const prova = async <T,>(nome: string, fai: () => Promise<T | null>): Promise<T | null> => {
    try {
      return await fai();
    } catch (e) {
      console.error(`Recap della settimana: ${nome} non disponibile.`, (e as Error).message);
      return null;
    }
  };
  const [s, i, al, m, ag] = await Promise.all([
    prova("spese", () => spese(da, oggi)),
    prova("investimenti", () => investimenti(da, oggi)),
    prova("allenamenti", () => allenamenti(da, oggi)),
    prova("alimentazione", () => alimentazione(da, oggi)),
    prova("agenda", () => agenda(da, oggi)),
  ]);
  return { da, a: oggi, spese: s, investimenti: i, allenamenti: al, alimentazione: m, agenda: ag };
}
