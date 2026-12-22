import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPesoCorporeoTraDate } from "@/lib/alimentazione/queries";
import { giorniPrimaISO, oggiItaliaISO } from "@/lib/cron/data-italia";
import { aggiornaPrezzi } from "@/lib/investimenti/aggiorna-prezzi";
import { getPosizioniCorrenti } from "@/lib/investimenti/queries";
import { sendPushToOwner } from "@/lib/push/send";
import { ritmoBudget } from "@/lib/spese/budget";
import { getBudgetMensile, getSpesePerRicorrenti, getTotaliPeriodo } from "@/lib/spese/queries";
import { aggiungiMesi, normalizzaTitolo, trovaRicorrenti } from "@/lib/spese/ricorrenti";
import { messaggioCompleanni } from "./compleanni";
import {
  consigli, giornoPesata, messaggioBudget, messaggioEvento, messaggioInsolite, messaggioPrezzi,
  movimentiForti, sogliaBudget, speseInsolite, type SpesaNota,
} from "./messaggi";
import { getCompleanni, getImpostazioniAvvisi, liberaAvviso, prenotaAvviso } from "./queries";
import type { Messaggio } from "./tipi";

// Invia un avviso una volta sola per chiave. Restituisce true se è partito.
async function invia(chiave: string, m: Messaggio | null, url: string): Promise<boolean> {
  if (!m || !(await prenotaAvviso(chiave))) return false;
  const esito = await sendPushToOwner({ ...m, url, tag: chiave });
  if (esito.ok && esito.sent > 0) return true;
  await liberaAvviso(chiave);
  return false;
}

// Gli eventi li ha già prenotati avvisi_tick() nel database.
export async function avvisaEventi(ids: string[]): Promise<number> {
  const { data, error } = await createAdminClient().from("eventi").select("id, titolo, luogo, data_inizio").in("id", ids);
  if (error) throw new Error(error.message);
  let inviati = 0;
  for (const e of data ?? []) {
    const m = messaggioEvento(e, new Date());
    if (!m) continue;
    const esito = await sendPushToOwner({ ...m, url: "/agenda", tag: `evento-${e.id}` });
    if (esito.ok) inviati += esito.sent > 0 ? 1 : 0;
  }
  return inviati;
}

async function avvisaBudget(oggi: string): Promise<boolean> {
  const { importo } = await getBudgetMensile();
  if (!importo) return false;
  const { uscite } = await getTotaliPeriodo(`${oggi.slice(0, 8)}01`, oggi);
  const soglia = sogliaBudget(importo, uscite);
  if (!soglia) return false;
  const r = ritmoBudget(importo, uscite, oggi);
  return invia(`budget:${oggi.slice(0, 7)}:${soglia}`, messaggioBudget(soglia, r.residuo, r.giorniRimasti), "/spese");
}

// Giro delle 9: ogni pezzo è indipendente, un errore non ferma gli altri.
export async function avvisaGiornata(): Promise<string[]> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  const oggi = oggiItaliaISO();
  const inviati: string[] = [];
  const pezzi: [string, boolean, () => Promise<boolean>][] = [
    ["compleanni", imp.compleanni, async () => {
      const { compleanni } = await getCompleanni();
      const a = await invia(`compleanni:oggi:${oggi}`, messaggioCompleanni(compleanni, oggi, "oggi"), "/agenda/compleanni");
      const b = await invia(`compleanni:domani:${oggi}`, messaggioCompleanni(compleanni, oggi, "domani"), "/agenda/compleanni");
      return a || b;
    }],
    ["peso", imp.peso && giornoPesata(oggi), async () => {
      const pesate = await getPesoCorporeoTraDate(`${oggi.slice(0, 8)}01`, oggi);
      if (pesate.length) return false;
      return invia(`peso:${oggi}`, { title: "⚖️ È ora della pesata del mese", body: "Bastano dieci secondi: tocca e scrivi il peso." }, "/alimentazione/profilo");
    }],
    ["budget", imp.budget, () => avvisaBudget(oggi)],
  ];
  for (const [nome, acceso, fai] of pezzi) {
    if (!acceso) continue;
    try {
      if (await fai()) inviati.push(nome);
    } catch (e) {
      console.error(`Avvisi: ${nome} non riuscito.`, (e as Error).message);
    }
  }
  return inviati;
}

export async function avvisaPrezzi(): Promise<number> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  if (!imp.prezzi) return 0;
  await aggiornaPrezzi();
  const oggi = oggiItaliaISO();
  const forti = movimentiForti(
    (await getPosizioniCorrenti()).flatMap((p) =>
      p.variazioneOggi && p.quantitaValore > 0 ? [{ id: p.asset.id, nome: p.asset.nome, percentuale: p.variazioneOggi.percentuale }] : []
    ),
    imp.soglia_pct
  );
  // Un titolo già segnalato alle 17:45 non torna alle 22:15.
  const nuovi = [];
  for (const m of forti) if (await prenotaAvviso(`prezzo:${m.id}:${oggi}`)) nuovi.push(m);
  const messaggio = messaggioPrezzi(nuovi);
  if (!messaggio) return 0;
  const esito = await sendPushToOwner({ ...messaggio, url: "/investimenti", tag: "prezzi" });
  if (esito.ok && esito.sent > 0) return nuovi.length;
  for (const m of nuovi) await liberaAvviso(`prezzo:${m.id}:${oggi}`);
  return 0;
}

// Uscite per categoria nel mese fino a oggi e media, negli stessi giorni, dei tre mesi prima.
async function confrontoCategorie(oggi: string) {
  const mesi = [0, -1, -2, -3].map((n) => ({ da: aggiungiMesi(`${oggi.slice(0, 8)}01`, n), a: aggiungiMesi(oggi, n) }));
  const admin = createAdminClient();
  const somme = await Promise.all(
    mesi.map(async ({ da, a }) => {
      const per = new Map<string, number>();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await admin
          .from("spese_con_categoria")
          .select("categoria_nome, importo")
          .gte("data", da)
          .lte("data", a)
          .order("id")
          .range(from, from + 999);
        if (error) throw new Error(error.message);
        for (const r of data ?? []) if (r.categoria_nome) per.set(r.categoria_nome, (per.get(r.categoria_nome) ?? 0) + Number(r.importo));
        if (!data || data.length < 1000) return per;
      }
    })
  );
  return [...somme[0]].map(([nome, mese]) => ({ nome, mese, media: somme.slice(1).reduce((t, s) => t + (s.get(nome) ?? 0), 0) / 3 }));
}

export async function avvisaConsiglio(): Promise<boolean> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  if (!imp.consiglio) return false;
  const oggi = oggiItaliaISO();
  const [spese, categorie] = await Promise.all([getSpesePerRicorrenti(oggi), confrontoCategorie(oggi)]);
  // Uno solo a settimana: il primo che non ha già ricevuto.
  for (const c of consigli({ oggi, ricorrenti: trovaRicorrenti(spese, oggi), categorie })) {
    if (await invia(c.chiave, { title: c.title, body: c.body }, c.url)) return true;
  }
  return false;
}

// Storico dei movimenti da leggere PRIMA dell'inserimento di un import, così le
// righe nuove non si confrontano con se stesse. Mai un errore: è un di più.
export async function storicoPerAvvisi(): Promise<SpesaNota[] | null> {
  try {
    const { impostazioni, mancaTabella } = await getImpostazioniAvvisi();
    if (mancaTabella || !impostazioni.spese_insolite) return null;
    return await getSpesePerRicorrenti(oggiItaliaISO());
  } catch {
    return null;
  }
}

export async function avvisaDopoImport(nuove: SpesaNota[], storico: SpesaNota[] | null): Promise<void> {
  try {
    const { impostazioni: imp, mancaTabella } = await getImpostazioniAvvisi();
    if (mancaTabella || !nuove.length) return;
    const oggi = oggiItaliaISO();
    if (imp.spese_insolite && storico) {
      const m = messaggioInsolite(speseInsolite(nuove, storico, normalizzaTitolo, giorniPrimaISO(oggi, 21)));
      if (m) await sendPushToOwner({ ...m, url: "/spese/gestione", tag: "spese-insolite" });
    }
    if (imp.budget) await avvisaBudget(oggi);
  } catch (e) {
    console.error("Avvisi dopo l'import non riusciti.", (e as Error).message);
  }
}
