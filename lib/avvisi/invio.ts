import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventiDiOggi } from "@/lib/agenda/digest";
import { getEventiRange } from "@/lib/agenda/queries";
import { getPastiByData, getPesoCorporeoTraDate } from "@/lib/alimentazione/queries";
import { giorniPrimaISO, oggiItaliaISO } from "@/lib/cron/data-italia";
import { aggiornaPrezzi } from "@/lib/investimenti/aggiorna-prezzi";
import { getPosizioniCorrenti } from "@/lib/investimenti/queries";
import { variazioneTotale } from "@/lib/investimenti/variazione-giorno";
import { esitoInvio } from "@/lib/email/esito-invio";
import { sendPushToOwner } from "@/lib/push/send";
import { getDiario } from "@/lib/oggi/queries";
import { getSpesePerRicorrenti, getTotaliPeriodo } from "@/lib/spese/queries";
import { normalizzaTitolo } from "@/lib/spese/ricorrenti";
import { messaggioCompleanni } from "./compleanni";
import {
  giornoPesata, messaggioApertura, messaggioDiario, messaggioEvento, messaggioInsolite, messaggioPrezzi,
  movimentiForti, speseInsolite, type SpesaNota,
} from "./messaggi";
import { getCompleanni, getImpostazioniAvvisi, liberaAvviso, prenotaAvviso } from "./queries";
import { emailSettimana } from "./settimana";
import { raccogliSettimana } from "./settimana-dati";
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

// Giro delle 9: ogni pezzo è indipendente, un errore non ferma gli altri.
export async function avvisaGiornata(): Promise<string[]> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  const oggi = oggiItaliaISO();
  const inviati: string[] = [];
  const pezzi: [string, boolean, () => Promise<boolean>][] = [
    ["compleanni", imp.compleanni, async () => {
      const { compleanni } = await getCompleanni();
      let partito = false;
      for (const quando of ["oggi", "due-settimane", "mese"] as const) {
        if (await invia(`compleanni:${quando}:${oggi}`, messaggioCompleanni(compleanni, oggi, quando), "/agenda/compleanni")) partito = true;
      }
      return partito;
    }],
    ["peso", imp.peso && giornoPesata(oggi), async () => {
      const pesate = await getPesoCorporeoTraDate(`${oggi.slice(0, 8)}01`, oggi);
      if (pesate.length) return false;
      return invia(`peso:${oggi}`, { title: "⚖️ È ora della pesata del mese", body: "Bastano dieci secondi: tocca e scrivi il peso." }, "/alimentazione/profilo");
    }],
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
  // Un titolo già segnalato oggi non torna al controllo dopo.
  const nuovi = [];
  for (const m of forti) if (await prenotaAvviso(`prezzo:${m.id}:${oggi}`)) nuovi.push(m);
  const messaggio = messaggioPrezzi(nuovi);
  if (!messaggio) return 0;
  const esito = await sendPushToOwner({ ...messaggio, url: "/investimenti", tag: "prezzi" });
  if (esito.ok && esito.sent > 0) return nuovi.length;
  for (const m of nuovi) await liberaAvviso(`prezzo:${m.id}:${oggi}`);
  return 0;
}

// Apertura di Wall Street (orario e festività li decide avvisi_tick()).
export async function avvisaApertura(): Promise<boolean> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  if (!imp.prezzi) return false;
  await aggiornaPrezzi();
  const posizioni = (await getPosizioniCorrenti()).filter((p) => p.quantitaValore > 0);
  const mossi = posizioni.flatMap((p) => (p.variazioneOggi ? [{ id: p.asset.id, nome: p.asset.nome, percentuale: p.variazioneOggi.percentuale }] : []));
  const totale = variazioneTotale(posizioni.map((p) => ({ variazione: p.variazioneOggi, valoreAttuale: p.valoreAttuale })));
  return invia(`apertura:${oggiItaliaISO()}`, messaggioApertura(mossi, totale), "/investimenti");
}

// Alle 23: apre il Diario sul giorno di oggi. Non parte solo se la giornata ha già sia
// l'umore sia la nota: segnata di fretta a metà giornata, la sera si può completare.
export async function avvisaDiario(): Promise<boolean> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  if (!imp.diario) return false;
  const oggi = oggiItaliaISO();
  const { voci } = await getDiario(oggi, oggi).catch(() => ({ voci: [] }));
  if (voci[0]?.nota) return false;
  const [eventi, uscite, kcal] = await Promise.all([
    getEventiRange(giorniPrimaISO(oggi, 1), giorniPrimaISO(oggi, -2)).then((e) => eventiDiOggi(e, oggi).length).catch(() => null),
    getTotaliPeriodo(oggi, oggi).then((t) => t.uscite).catch(() => null),
    getPastiByData(oggi).then((p) => p.reduce((s, x) => s + Number(x.kcal), 0)).catch(() => null),
  ]);
  return invia(`diario:${oggi}`, messaggioDiario({ eventi, uscite, kcal }), `/oggi/diario?giorno=${oggi}`);
}

// Recap della domenica: solo email, niente notifica (scelta di Lorenzo). Se
// l'invio fallisce si libera il giro: avvisi_tick() ci riprova entro le 20.
export async function inviaRecapSettimana(): Promise<boolean> {
  const { impostazioni: imp } = await getImpostazioniAvvisi();
  if (!imp.consiglio) return false;
  const oggi = oggiItaliaISO();
  const chiave = `recap:${oggi}`;
  if (!(await prenotaAvviso(chiave))) return false;
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const destinatario = process.env.AGENDA_ALERT_EMAIL;
    if (!apiKey || !destinatario) throw new Error("RESEND_API_KEY o AGENDA_ALERT_EMAIL mancante");
    const sito = process.env.NEXT_PUBLIC_SITE_URL || "https://lorenzo-de-luca.com";
    const email = emailSettimana(await raccogliSettimana(oggi), sito.replace(/\/$/, ""));
    const esito = await esitoInvio(() =>
      new Resend(apiKey).emails.send({ from: process.env.RESEND_FROM_EMAIL || "Radar <onboarding@resend.dev>", to: destinatario, ...email })
    );
    if (!esito.ok) throw new Error(esito.motivo);
    return true;
  } catch (e) {
    await liberaAvviso(chiave);
    await liberaAvviso(`giro:settimana:domenica:${oggi}`);
    throw e;
  }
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
  } catch (e) {
    console.error("Avvisi dopo l'import non riusciti.", (e as Error).message);
  }
}
