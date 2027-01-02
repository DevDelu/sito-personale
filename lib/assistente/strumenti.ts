import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTotaliPeriodo } from "@/lib/spese/queries";
import { getPosizioniCorrenti } from "@/lib/investimenti/queries";
import { getAlimenti, getPastiByData, getPastiTraDate, getPesoCorporeoTraDate, getRiepilogoTdee } from "@/lib/alimentazione/queries";
import { trovaAlimento } from "@/lib/alimentazione/fonti-alimenti";
import { colonneMomento, etichettaMomento, leggiMomento, momentoDi, type Momento } from "@/lib/alimentazione/momenti";
import { calcolaVoce, cercaVoce, kcal100, momentoDallOra, riepilogoPasto, titoloPasto, type VoceDetta, type VocePasto } from "@/lib/alimentazione/pasto-assistente";
import { getSessioniFatte } from "@/lib/allenamento/queries";
import { giorniPrimaISO } from "@/lib/cron/data-italia";
import { media, oreSonno } from "@/lib/garmin/dati";
import { getSaluteGarmin } from "@/lib/garmin/queries";
import { getAcquaTraDate, getCreatinaTraDate, getIntegratoriTraDate } from "@/lib/oggi/queries";
import { oraItalia } from "@/lib/oggi/giornata";
import { inserisciFeedback } from "@/lib/feedback/queries";
import { FEEDBACK_TIPI, type AttritoEvento, type FeedbackTipo } from "@/lib/feedback/types";
import { categoriaPerNome } from "./categorie";
import { routeModello } from "./pagina";
import { chiudiBozza } from "./bozze";
import { leggiEvento, riepilogoEvento } from "./evento";
import { bozzaDaSostituire, bozzeDaChiudere, esitoSenzaBozze, NOTA_SOLO_PULSANTE } from "./bozze-visibili";
import { dataValida, formattaEuro } from "./date";
import type { DefinizioneStrumento } from "./groq";
import { opzionaliNullabili } from "./schema-strumenti";

// Strumenti che l'LLM può chiamare. Regola: le letture vanno dirette su
// Supabase riusando le query dei moduli; l'unica scrittura sui dati
// (proponi_movimento) crea solo una BOZZA, confermata poi da Lorenzo col
// bottone. L'LLM non tocca mai spese/depositi direttamente.

export type Categoria = { id: string; nome: string; tipo: string };

export type Contesto = {
  oggi: string;
  categorie: Categoria[];
  // momento: solo per i pasti, la card lo fa cambiare prima della conferma.
  bozze: { id: string; riepilogo: string; momento?: Momento }[];
  // Bozze chiuse a voce in questo messaggio: la UI aggiorna le card.
  bozzeChiuse: { id: string; stato: "confermata" | "annullata"; messaggio?: string }[];
  canale?: "telegram" | "voce";
  // Solo voce: bozze in attesa che Lorenzo ha sullo schermo.
  bozzeViste?: string[];
  // Pagina da cui Lorenzo ha aperto l'assistente (solo voce): i feedback
  // senza un "dove" esplicito si riferiscono a quella.
  pagina?: string;
  // Errore che ha fatto comparire "Qualcosa non va? Dimmelo".
  attrito?: AttritoEvento;
};

// Finestra delle bozze ancora aperte che il modello può annullare o che una
// correzione può sostituire: oltre, una bozza dimenticata non si tocca.
const FINESTRA_CONFERMA_MIN = 30;

type Args = Record<string, unknown>;

const testo = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const DEFINIZIONI: DefinizioneStrumento[] = opzionaliNullabili([
  {
    type: "function",
    function: {
      name: "proponi_movimento",
      description:
        "Prepara una spesa o un'entrata da registrare. Non la salva: si salva solo quando Lorenzo tocca Conferma. Chiamala una volta per ogni movimento citato; se Lorenzo corregge una proposta ancora in attesa, richiamala con correzione: true.",
      parameters: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["spesa", "entrata"] },
          titolo: { type: "string", description: "Esercente o descrizione breve, es. 'Carrefour', 'Pizza con amici'" },
          importo: { type: "number", description: "Importo in euro, positivo" },
          data: { type: "string", description: "YYYY-MM-DD. Ometti se è oggi" },
          categoria: { type: "string", description: "Una delle categorie esistenti del tipo giusto" },
          descrizione: { type: "string" },
          correzione: { type: "boolean", description: "true se Lorenzo sta correggendo una proposta precedente non ancora confermata: la nuova la sostituisce" },
        },
        required: ["tipo", "titolo", "importo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "gestisci_bozze_in_attesa",
      description:
        "Annulla spese, pasti ed eventi proposti negli ultimi minuti e non ancora confermati, SOLO se Lorenzo chiede di annullarli. Non può confermare né salvare: quello lo fa solo Lorenzo toccando Conferma.",
      parameters: {
        type: "object",
        properties: { azione: { type: "string", enum: ["annulla"] } },
        required: ["azione"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "riepilogo_movimenti",
      description: "Totali di entrate e uscite in un periodo, con le uscite divise per categoria.",
      parameters: {
        type: "object",
        properties: { da: { type: "string", description: "YYYY-MM-DD" }, a: { type: "string", description: "YYYY-MM-DD" } },
        required: ["da", "a"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cerca_movimenti",
      description: "Elenco dei movimenti più recenti, filtrabili per periodo, testo, categoria e tipo.",
      parameters: {
        type: "object",
        properties: {
          da: { type: "string" },
          a: { type: "string" },
          testo: { type: "string", description: "Cerca nel titolo e nella descrizione" },
          categoria: { type: "string" },
          tipo: { type: "string", enum: ["spesa", "entrata"] },
          limite: { type: "number", description: "Massimo 30, default 10" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "salute_periodo",
      description: "Salute degli ultimi giorni: sonno, passi e battito dall'orologio, acqua bevuta, creatina e integratori presi, allenamenti fatti, peso, kcal mangiate. Un valore mancante significa non registrato, mai zero.",
      parameters: { type: "object", properties: { giorni: { type: "number", description: "Quanti giorni fino a oggi, da 1 a 30. Default 7" } } },
    },
  },
  {
    type: "function",
    function: {
      name: "portafoglio_investimenti",
      description: "Posizioni aperte con valore attuale, costo di carico e plusvalenza.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "proponi_pasto",
      description:
        "Prepara un pasto da registrare quando Lorenzo dice cosa ha mangiato. Non lo salva: si salva solo quando Lorenzo tocca Conferma. Se corregge un pasto ancora in attesa, richiamala con correzione: true. Una chiamata per pasto, con tutti gli alimenti. Stima i grammi se non li dice (porzione normale) e dai SEMPRE anche kcal e macro stimati per la porzione: valgono i valori del catalogo o delle tabelle nutrizionali se l'alimento si trova lì, la stima serve da controllo. Compila sempre `inglese`.",
      parameters: {
        type: "object",
        properties: {
          tipo_pasto: { type: "string", enum: ["colazione", "spuntino", "pranzo", "merenda", "cena"], description: "Quello che dice Lorenzo: 'spuntino' è di metà mattina, 'merenda' di pomeriggio; se dice spuntino resta spuntino a qualunque ora. Ometti se non lo dice: si deduce dall'ora" },
          data: { type: "string", description: "YYYY-MM-DD. Ometti se è oggi" },
          voci: {
            type: "array",
            items: {
              type: "object",
              properties: {
                alimento: { type: "string" },
                grammi: { type: "number" },
                kcal: { type: "number", description: "kcal della porzione" },
                // Opzionali dentro l'array: nullabili a mano (opzionaliNullabili guarda solo il primo livello).
                proteine: { type: ["number", "null"], description: "grammi di proteine della porzione" },
                carboidrati: { type: ["number", "null"] },
                grassi: { type: ["number", "null"] },
                inglese: { type: ["string", "null"], description: "Nome generico in inglese per cercarlo nelle tabelle USDA, alimento prima e poi lo stato, es. 'rice white cooked', 'chicken breast roasted', 'apple raw'. Mai la marca" },
                marca: { type: ["string", "null"], description: "Marca o insegna solo se la dice, es. 'Barilla', 'Mulino Bianco'" },
              },
              required: ["alimento", "grammi", "kcal"],
            },
          },
          correzione: { type: "boolean", description: "true se Lorenzo sta correggendo una proposta precedente non ancora confermata: la nuova la sostituisce" },
        },
        required: ["voci"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "proponi_evento",
      description:
        "Prepara un evento o appuntamento da mettere in agenda (e su Google Calendar). Non lo salva: si salva solo quando Lorenzo tocca Conferma. Se corregge un evento ancora in attesa, richiamala con correzione: true. Una chiamata per evento. Se manca il giorno chiedilo prima.",
      parameters: {
        type: "object",
        properties: {
          titolo: { type: "string", description: "Titolo breve, es. 'Dentista', 'Cena con Marco'" },
          data: { type: "string", description: "Giorno di inizio, YYYY-MM-DD" },
          ora_inizio: { type: "string", description: "HH:MM ora italiana. Ometti se dura tutto il giorno o se non dice l'ora" },
          ora_fine: { type: "string", description: "HH:MM. Ometti se non la dice: vale un'ora" },
          data_fine: { type: "string", description: "YYYY-MM-DD, solo se finisce in un altro giorno" },
          luogo: { type: "string" },
          correzione: { type: "boolean", description: "true se Lorenzo sta correggendo una proposta precedente non ancora confermata: la nuova la sostituisce" },
        },
        required: ["titolo", "data"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "alimentazione_giorno",
      description: "Pasti registrati in un giorno con kcal e macro, confrontati col target kcal.",
      parameters: { type: "object", properties: { data: { type: "string", description: "YYYY-MM-DD, default oggi" } } },
    },
  },
  {
    type: "function",
    function: {
      name: "segnala_modifica",
      description:
        "Registra un problema, una cosa complicata o un'idea di miglioramento per l'app Radar. Finisce nel ciclo dei feedback lavorato dagli agenti.",
      parameters: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: [...FEEDBACK_TIPI] },
          testo: { type: "string", description: "La richiesta completa, con le parole di Lorenzo" },
          pagina: { type: "string", description: "Route interessata se chiara, es. /spese, /alimentazione" },
        },
        required: ["tipo", "testo"],
      },
    },
  },
]);

// Correzione: la proposta nuova prende il posto della precedente dello stesso
// genere ancora in attesa, che si annulla (resta una sola card da confermare).
async function sostituisciPrecedente(args: Args, ctx: Contesto, tipoNuovo: string, idNuovo: string) {
  if (args.correzione !== true) return;
  const da = new Date(Date.now() - FINESTRA_CONFERMA_MIN * 60_000).toISOString();
  const { data, error } = await createAdminClient()
    .from("assistente_bozze")
    .select("id, tipo, created_at")
    .eq("stato", "in_attesa")
    .gte("created_at", da);
  if (error) throw new Error(error.message);
  const viste = [...(ctx.bozzeViste ?? []), ...ctx.bozze.map((b) => b.id)];
  const vecchia = bozzaDaSostituire(data ?? [], tipoNuovo, ctx.canale, viste, idNuovo);
  if (!vecchia) return;
  const esito = await chiudiBozza(vecchia.id, "annulla");
  if (esito.ok) ctx.bozzeChiuse.push({ id: vecchia.id, stato: "annullata", messaggio: "Sostituita dalla correzione" });
}

async function proponiMovimento(args: Args, ctx: Contesto) {
  const tipo = args.tipo === "entrata" ? "entrata" : "spesa";
  const titolo = testo(args.titolo);
  const importo = Math.round(Number(args.importo) * 100) / 100;
  if (!titolo) return { errore: "Manca il titolo." };
  if (!Number.isFinite(importo) || importo <= 0) return { errore: "Importo non valido." };
  const data = args.data === undefined || args.data === "" ? ctx.oggi : args.data;
  if (!dataValida(data, ctx.oggi)) return { errore: `Data non valida: ${String(args.data)}` };

  const categoria = categoriaPerNome(testo(args.categoria) || undefined, ctx.categorie, tipo);
  const admin = createAdminClient();
  const { data: riga, error } = await admin
    .from("assistente_bozze")
    .insert({
      tipo,
      titolo,
      importo,
      data,
      categoria_id: categoria.id,
      descrizione: testo(args.descrizione, 500) || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await sostituisciPrecedente(args, ctx, tipo, riga.id);

  const riepilogo =
    `${tipo === "spesa" ? "💸 Spesa" : "💰 Entrata"}: ${titolo} — ${formattaEuro(importo)}\n` +
    `📅 ${data}  🏷️ ${categoria.nome}${categoria.riconosciuta ? "" : " (categoria da verificare)"}`;
  ctx.bozze.push({ id: riga.id, riepilogo });
  return { bozza_creata: true, riepilogo, nota: "Lorenzo vedrà i bottoni Conferma/Annulla: non chiedere altra conferma." };
}


async function proponiPasto(args: Args, ctx: Contesto) {
  const momento = leggiMomento(args.tipo_pasto) ?? momentoDallOra(oraItalia(new Date()));
  const data = args.data === undefined || args.data === "" ? ctx.oggi : args.data;
  if (!dataValida(data, ctx.oggi)) return { errore: `Data non valida: ${String(args.data)}` };
  const grezze = Array.isArray(args.voci) ? (args.voci as VoceDetta[]).slice(0, 15) : [];
  if (!grezze.length) return { errore: "Dimmi almeno un alimento." };
  const catalogo = await getAlimenti();
  const voci: VocePasto[] = [];
  // Fuori dal catalogo si cerca tutto insieme: ogni attesa si sente nella voce.
  const trovati = await Promise.all(
    grezze.map((g) =>
      typeof g?.alimento !== "string" || cercaVoce(g, catalogo)
        ? null
        : trovaAlimento({ nome: g.alimento, inglese: testo(g.inglese, 100), marca: testo(g.marca, 60), kcal100Stimate: kcal100(g) }).catch(() => null)
    )
  );
  for (const [i, g] of grezze.entries()) {
    const v = calcolaVoce(g, catalogo, trovati[i]);
    if ("errore" in v) return v;
    voci.push(v);
  }
  const kcal = voci.reduce((s, v) => s + v.kcal, 0);
  const admin = createAdminClient();
  const { data: riga, error } = await admin
    .from("assistente_bozze")
    .insert({ tipo: "pasto", titolo: titoloPasto(momento, voci), importo: null, data, pasto: { ...colonneMomento(momento), voci } })
    .select("id")
    .single();
  if (error) throw new Error(/importo|pasto|check/i.test(error.message) ? "Manca la migration 043 su Supabase per registrare i pasti a voce." : error.message);
  await sostituisciPrecedente(args, ctx, "pasto", riga.id);
  const riepilogo = riepilogoPasto(momento, data as string, voci);
  ctx.bozze.push({ id: riga.id, riepilogo, momento });
  return { bozza_creata: true, kcal_totali: kcal, riepilogo, nota: "Lorenzo vedrà Conferma/Annulla e può cambiare il pasto dalla card: non chiedere altra conferma." };
}

async function proponiEvento(args: Args, ctx: Contesto) {
  const titolo = testo(args.titolo);
  if (!titolo) return { errore: "Manca il titolo." };
  const evento = leggiEvento(args, ctx.oggi);
  if ("errore" in evento) return evento;
  const { data: riga, error } = await createAdminClient()
    .from("assistente_bozze")
    .insert({ tipo: "evento", titolo, importo: null, data: evento.inizio.slice(0, 10), evento })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await sostituisciPrecedente(args, ctx, "evento", riga.id);
  const riepilogo = riepilogoEvento(titolo, evento);
  ctx.bozze.push({ id: riga.id, riepilogo });
  return { bozza_creata: true, riepilogo, nota: "Lorenzo vedrà Conferma/Annulla: non chiedere altra conferma." };
}

const etichettaBozza = (b: { titolo: string; importo: number | null; tipo?: string }) =>
  b.importo === null ? b.titolo : `${b.titolo} ${formattaEuro(Number(b.importo))}`;

async function gestisciBozze(args: Args, ctx: Contesto) {
  // Confermare non è mai del modello: si salva solo col tocco su Conferma.
  if (args.azione === "conferma") return { nessun_movimento_salvato: true, nota: NOTA_SOLO_PULSANTE };
  const azione = args.azione === "annulla" ? "annulla" : null;
  if (!azione) return { errore: "Azione non valida." };
  const admin = createAdminClient();
  const da = new Date(Date.now() - FINESTRA_CONFERMA_MIN * 60_000).toISOString();
  const { data, error } = await admin
    .from("assistente_bozze")
    .select("id, titolo, importo, tipo")
    .eq("stato", "in_attesa")
    .gte("created_at", da)
    .order("created_at");
  if (error) throw new Error(error.message);
  // Bozze ancora a schermo ma già chiuse sul server (risposta persa dopo il
  // salvataggio, bottone): si allinea la card e si dice che sono gestite.
  const aperte = new Set((data ?? []).map((b) => b.id));
  const daVerificare = (ctx.bozzeViste ?? []).filter((id) => !aperte.has(id));
  const giaGestite: string[] = [];
  if (daVerificare.length) {
    const { data: chiuse, error: errChiuse } = await admin
      .from("assistente_bozze")
      .select("id, titolo, importo, stato, tipo")
      .in("id", daVerificare)
      .neq("stato", "in_attesa");
    if (errChiuse) throw new Error(errChiuse.message);
    for (const b of chiuse ?? []) {
      giaGestite.push(`${etichettaBozza(b)}: ${b.stato}`);
      ctx.bozzeChiuse.push({ id: b.id, stato: b.stato });
    }
  }
  // Valgono anche le bozze nate in questo stesso messaggio ("segna e annulla").
  const viste = [...(ctx.bozzeViste ?? []), ...ctx.bozze.map((b) => b.id)];
  const scelte = bozzeDaChiudere(data ?? [], azione, ctx.canale, viste);
  if (!scelte.length) return esitoSenzaBozze(giaGestite, aperte.size > 0);
  const fatte: string[] = [];
  for (const b of scelte) {
    const esito = await chiudiBozza(b.id, azione);
    if (esito.ok) {
      fatte.push(etichettaBozza(b));
      ctx.bozzeChiuse.push({ id: b.id, stato: esito.stato, messaggio: esito.messaggio });
    }
  }
  return { azione, fatte, ...(giaGestite.length ? { gia_gestite: giaGestite } : {}) };
}

async function riepilogoMovimenti(args: Args, ctx: Contesto) {
  const da = testo(args.da);
  const a = testo(args.a);
  if (!dataValida(da, ctx.oggi) || !/^\d{4}-\d{2}-\d{2}$/.test(a)) return { errore: "Periodo non valido." };

  const admin = createAdminClient();
  const perCategoria = new Map<string, number>();
  const PAGINA = 1000;
  for (let off = 0; ; off += PAGINA) {
    const { data, error } = await admin
      .from("movimenti_con_categoria")
      .select("importo, categoria_nome")
      .eq("tipo", "spesa")
      .gte("data", da)
      .lte("data", a)
      .order("id")
      .range(off, off + PAGINA - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) {
      const k = r.categoria_nome ?? "Senza categoria";
      perCategoria.set(k, (perCategoria.get(k) ?? 0) + Number(r.importo));
    }
    if (!data || data.length < PAGINA) break;
  }
  const { entrate, uscite } = await getTotaliPeriodo(da, a);
  return {
    periodo: { da, a },
    entrate: Math.round(entrate * 100) / 100,
    uscite: Math.round(uscite * 100) / 100,
    saldo: Math.round((entrate - uscite) * 100) / 100,
    uscite_per_categoria: [...perCategoria.entries()]
      .sort((x, y) => y[1] - x[1])
      .map(([categoria, totale]) => ({ categoria, totale: Math.round(totale * 100) / 100 })),
  };
}

async function cercaMovimenti(args: Args) {
  const limite = Math.min(Math.max(Number(args.limite) || 10, 1), 30);
  const admin = createAdminClient();
  let q = admin
    .from("movimenti_con_categoria")
    .select("tipo, data, titolo, importo, categoria_nome, descrizione")
    .order("data", { ascending: false })
    .limit(limite);
  const t = testo(args.testo, 60).replace(/[%,()]/g, "");
  if (t) q = q.or(`titolo.ilike.%${t}%,descrizione.ilike.%${t}%`);
  if (testo(args.categoria)) q = q.ilike("categoria_nome", testo(args.categoria));
  if (args.tipo === "spesa" || args.tipo === "entrata") q = q.eq("tipo", args.tipo);
  if (/^\d{4}-\d{2}-\d{2}$/.test(testo(args.da))) q = q.gte("data", testo(args.da));
  if (/^\d{4}-\d{2}-\d{2}$/.test(testo(args.a))) q = q.lte("data", testo(args.a));
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return { movimenti: (data ?? []).map((r) => ({ ...r, importo: Number(r.importo) })) };
}

async function portafoglio() {
  const posizioni = await getPosizioniCorrenti();
  const r2 = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);
  return {
    posizioni: posizioni.map((p) => ({
      nome: p.asset.nome,
      quantita: p.quantitaValore,
      prezzo_attuale: r2(p.prezzoAttuale),
      prezzo_del: p.prezzoAttualeData,
      valore: r2(p.valoreAttuale),
      costo_carico: r2(p.costoTotaleCarico),
      plusvalenza: r2(p.plusvalenzaAssoluta),
      plusvalenza_pct: r2(p.plusvalenzaPercentuale),
      dati_incompleti: p.datiIncompleti || p.hasStimato || p.hasSconosciuto,
    })),
    valore_totale: r2(posizioni.reduce((s, p) => s + (p.valoreAttuale ?? 0), 0)),
  };
}

async function alimentazioneGiorno(args: Args, ctx: Contesto) {
  const data = dataValida(args.data, ctx.oggi) ? (args.data as string) : ctx.oggi;
  const [pasti, tdee] = await Promise.all([getPastiByData(data), getRiepilogoTdee()]);
  const somma = (k: "kcal" | "proteine_g" | "carboidrati_g" | "grassi_g") =>
    Math.round(pasti.reduce((s, p) => s + Number(p[k]), 0));
  return {
    data,
    pasti: pasti.map((p) => ({ tipo: etichettaMomento(momentoDi(p, (iso) => oraItalia(new Date(iso)))), alimento: p.alimento_nome, grammi: p.quantita_g, kcal: Math.round(p.kcal) })),
    totali: { kcal: somma("kcal"), proteine_g: somma("proteine_g"), carboidrati_g: somma("carboidrati_g"), grassi_g: somma("grassi_g") },
    target_kcal: tdee.ok ? Math.round(tdee.targetKcal) : null,
  };
}

async function salutePeriodo(args: Args, ctx: Contesto) {
  const n = Math.min(30, Math.max(1, Math.round(Number(args.giorni) || 7)));
  const da = giorniPrimaISO(ctx.oggi, n - 1);
  const [garmin, acqua, creatina, integratori, sessioni, pesi, pasti] = await Promise.allSettled([
    getSaluteGarmin(da, ctx.oggi),
    getAcquaTraDate(da, ctx.oggi),
    getCreatinaTraDate(da, ctx.oggi),
    getIntegratoriTraDate(da, ctx.oggi),
    getSessioniFatte(),
    getPesoCorporeoTraDate(giorniPrimaISO(ctx.oggi, 90), ctx.oggi),
    getPastiTraDate(da, ctx.oggi),
  ]);
  const g = garmin.status === "fulfilled" ? garmin.value.giorni : [];
  const sonno = media(g.map((x) => x.sonno_min));
  const kcal = new Map<string, number>();
  for (const p of pasti.status === "fulfilled" ? pasti.value : []) kcal.set(p.data, (kcal.get(p.data) ?? 0) + p.kcal);
  const peso = pesi.status === "fulfilled" ? [...pesi.value].sort((a, b) => a.data.localeCompare(b.data)) : [];
  return {
    da,
    a: ctx.oggi,
    orologio: garmin.status === "fulfilled" && garmin.value.garmin ? "collegato" : "non collegato: niente sonno, passi e battito",
    sonno_medio: sonno === null ? null : oreSonno(sonno),
    passi_medi: media(g.map((x) => x.passi)),
    battito_a_riposo_medio: media(g.map((x) => x.battito_riposo)),
    acqua_ml_per_giorno: acqua.status === "fulfilled" ? acqua.value.giorni : null,
    creatina_g_per_giorno: creatina.status === "fulfilled" && !creatina.value.mancaTabella ? creatina.value.giorni : null,
    integratori_presi: integratori.status === "fulfilled" && !integratori.value.mancaTabella ? integratori.value.giorni.map(({ data, integratore }) => ({ data, integratore })) : null,
    allenamenti: sessioni.status === "fulfilled" ? sessioni.value.filter((s) => s.data >= da && s.data <= ctx.oggi).length : null,
    peso: peso.length ? { ultimo_kg: peso.at(-1)!.peso_kg, data: peso.at(-1)!.data, primo_kg: peso[0].peso_kg, dal: peso[0].data } : null,
    kcal_medie_nei_giorni_registrati: media([...kcal.values()]),
    giorni_con_pasti: kcal.size,
  };
}

async function segnalaModifica(args: Args, ctx: Contesto) {
  const tipo = (FEEDBACK_TIPI as readonly string[]).includes(String(args.tipo)) ? (args.tipo as FeedbackTipo) : "idea";
  const corpo = testo(args.testo, 5000);
  if (!corpo) return { errore: "Testo vuoto." };
  // Pagina: quella detta da Lorenzo, altrimenti quella da cui ha aperto
  // l'assistente, altrimenti nessuna (bot Telegram).
  const detta = testo(args.pagina, 100);
  const pagina = detta.startsWith("/") ? detta : (ctx.pagina ?? "");
  const esito = await inserisciFeedback({
    route: pagina ? routeModello(pagina) : "/telegram",
    url: pagina || null,
    area: null,
    entita: null,
    punto: null,
    tipo,
    testo: corpo,
    // Origini già ammesse dal vincolo in DB: telegram per il bot, per la voce
    // "suggerimento" se nasce da un errore, altrimenti "pulsante" (aperta dal
    // pulsante centrale sulla pagina, come il vecchio pulsante feedback).
    origine: ctx.canale === "voce" ? (ctx.attrito ? "suggerimento" : "pulsante") : "telegram",
    contesto: { query_chiavi: [], viewport: "mobile", tema: "scuro", attrito: ctx.attrito ?? null },
  });
  return esito.ok ? { registrato: true } : { errore: esito.motivo };
}

export async function eseguiStrumento(nome: string, argomenti: string, ctx: Contesto): Promise<unknown> {
  let args: Args;
  try {
    args = argomenti ? (JSON.parse(argomenti) as Args) : {};
  } catch {
    return { errore: "Argomenti non validi (JSON)." };
  }
  switch (nome) {
    case "proponi_movimento":
      return proponiMovimento(args, ctx);
    case "proponi_pasto":
      return proponiPasto(args, ctx);
    case "proponi_evento":
      return proponiEvento(args, ctx);
    case "gestisci_bozze_in_attesa":
      return gestisciBozze(args, ctx);
    case "riepilogo_movimenti":
      return riepilogoMovimenti(args, ctx);
    case "cerca_movimenti":
      return cercaMovimenti(args);
    case "portafoglio_investimenti":
      return portafoglio();
    case "salute_periodo":
      return salutePeriodo(args, ctx);
    case "alimentazione_giorno":
      return alimentazioneGiorno(args, ctx);
    case "segnala_modifica":
      return segnalaModifica(args, ctx);
    default:
      return { errore: `Strumento sconosciuto: ${nome}` };
  }
}
