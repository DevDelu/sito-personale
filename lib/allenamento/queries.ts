import "server-only";
import { sessioneFatta } from "./sessione-vuota";
import { createAdminClient } from "@/lib/supabase/admin";
import { migliorSerie } from "./record";
import { leggiAPagine } from "./a-pagine";
import { durataMinuti } from "./passi";
import type {
  Esercizio,
  ImpegnoFisso,
  Scheda,
  SchedaEsercizioConNome,
  Sessione,
  SessioneElenco,
  SessioneLog,
  TipoScheda,
  TipoMetrica,
} from "./types";

function toNumber(v: unknown): number | null {
  return v === null || v === undefined ? null : Number(v);
}

export async function getImpegniFissi(): Promise<ImpegnoFisso[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("impegni_fissi")
    .select("*")
    .order("giorno_settimana");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getSchede(opts?: { includeArchiviate?: boolean }): Promise<Scheda[]> {
  const admin = createAdminClient();
  let query = admin.from("schede").select("*").order("nome");
  if (!opts?.includeArchiviate) query = query.eq("is_archiviata", false);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type SchedaConMeta = Scheda & {
  numBlocchi: number;
  numEsercizi: number;
  ultimoUtilizzo: string | null;
  minuti: number;
};

// Elenco per la pagina "Le mie schede" e per la selezione all'avvio
// allenamento: numero blocchi/esercizi e data ultimo utilizzo (max data tra
// le sessioni collegate) calcolati qui in JS, nessuna vista SQL dedicata
// (stesso principio di getUltimeSessioniConLog).
export async function getSchedeConMeta(opts?: { includeArchiviate?: boolean }): Promise<SchedaConMeta[]> {
  const admin = createAdminClient();
  const schede = await getSchede(opts);
  if (schede.length === 0) return [];

  const schedaIds = schede.map((s) => s.id);
  const [righeRes, sessioniRes] = await Promise.all([
    admin.from("scheda_esercizi").select("*").in("scheda_id", schedaIds),
    admin.from("sessioni").select("scheda_id, data").in("scheda_id", schedaIds),
  ]);
  if (righeRes.error) throw new Error(righeRes.error.message);
  if (sessioniRes.error) throw new Error(sessioniRes.error.message);

  const blocchiPerScheda = new Map<string, Set<string>>();
  const eserciziPerScheda = new Map<string, number>();
  for (const r of righeRes.data ?? []) {
    const schedaId = r.scheda_id as string;
    eserciziPerScheda.set(schedaId, (eserciziPerScheda.get(schedaId) ?? 0) + 1);
    const blocchi = blocchiPerScheda.get(schedaId) ?? new Set<string>();
    blocchi.add(r.blocco as string);
    blocchiPerScheda.set(schedaId, blocchi);
  }

  const ultimoUtilizzoPerScheda = new Map<string, string>();
  for (const s of sessioniRes.data ?? []) {
    const schedaId = s.scheda_id as string;
    const data = s.data as string;
    const attuale = ultimoUtilizzoPerScheda.get(schedaId);
    if (!attuale || data > attuale) ultimoUtilizzoPerScheda.set(schedaId, data);
  }

  return schede.map((scheda) => ({
    ...scheda,
    numBlocchi: blocchiPerScheda.get(scheda.id)?.size ?? 0,
    numEsercizi: eserciziPerScheda.get(scheda.id) ?? 0,
    ultimoUtilizzo: ultimoUtilizzoPerScheda.get(scheda.id) ?? null,
    minuti: durataMinuti(((righeRes.data ?? []) as SchedaEsercizioConNome[]).filter((r) => r.scheda_id === scheda.id)),
  }));
}

// Catalogo esercizi riusabile tra schede diverse (oggi solo "Full body
// casa"): l'editor di gestione scheda lo usa per proporre esercizi già
// esistenti invece di farne creare uno nuovo ogni volta.
export async function getEsercizi(): Promise<Esercizio[]> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("esercizi").select("*").order("nome");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getScheda(schedaId: string): Promise<Scheda | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("schede").select("*").eq("id", schedaId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}

// Righe ordinate per `ordine` (sequenza globale sulla scheda, non per
// blocco: vedi nota nella migration 016) con nome/tipo_metrica
// dell'esercizio già uniti, per non fare N query separate in UI.
export async function getSchedaEsercizi(schedaId: string): Promise<SchedaEsercizioConNome[]> {
  const admin = createAdminClient();
  const [scheEsRes, eserciziRes] = await Promise.all([
    admin.from("scheda_esercizi").select("*").eq("scheda_id", schedaId).order("ordine"),
    admin.from("esercizi").select("*"),
  ]);
  if (scheEsRes.error) throw new Error(scheEsRes.error.message);
  if (eserciziRes.error) throw new Error(eserciziRes.error.message);

  const eserciziMap = new Map<string, Esercizio>((eserciziRes.data ?? []).map((e) => [e.id, e]));

  return (scheEsRes.data ?? []).map((row) => {
    const esercizio = eserciziMap.get(row.esercizio_id);
    return {
      ...row,
      target_peso: toNumber(row.target_peso),
      esercizio_nome: esercizio?.nome ?? "Esercizio",
      tipo_metrica: esercizio?.tipo_metrica ?? "serie_rip",
      attrezzatura: esercizio?.attrezzatura ?? null,
    };
  });
}

export type StoricoEsercizio = { data: string; serie: SessioneLog[]; massimo: SessioneLog | null };

// Ultima volta e serie migliore per esercizio (non per riga di scheda): una scheda
// nuova parte già con i numeri fatti nelle altre. Ordinamento in JS, sola lettura.
export async function getStoricoEsercizi(
  righe: SchedaEsercizioConNome[],
  sessioneEsclusa: string
): Promise<Record<string, StoricoEsercizio>> {
  const tipi = new Map(righe.map((r) => [r.esercizio_id, r.tipo_metrica]));
  if (tipi.size === 0) return {};
  const admin = createAdminClient();
  const { data, error } = await leggiAPagine((da, a) =>
    admin
      .from("sessioni_log")
      .select("*, sessioni!inner(data), scheda_esercizi!inner(esercizio_id)")
      .in("scheda_esercizi.esercizio_id", [...tipi.keys()])
      .neq("sessione_id", sessioneEsclusa)
      .order("id")
      .range(da, a)
  );
  if (error) throw new Error(error.message);

  type Riga = SessioneLog & { sessioni: { data: string }; scheda_esercizi: { esercizio_id: string } };
  const perEsercizio = new Map<string, (SessioneLog & { data: string })[]>();
  for (const { sessioni, scheda_esercizi, ...log } of (data ?? []) as unknown as Riga[]) {
    const voce = { ...log, peso_effettivo: toNumber(log.peso_effettivo), data: sessioni.data };
    perEsercizio.set(scheda_esercizi.esercizio_id, [...(perEsercizio.get(scheda_esercizi.esercizio_id) ?? []), voce]);
  }
  return Object.fromEntries(
    [...perEsercizio].map(([id, log]) => {
      const ultima = log.reduce((m, l) => (l.data > m ? l.data : m), "");
      return [id, { data: ultima, serie: log.filter((l) => l.data === ultima), massimo: migliorSerie(tipi.get(id)!, log) }];
    })
  );
}

// Un allenamento di oggi iniziato e non finito ("Riprendo più tardi"): almeno una
// serie, ma né durata né sensazione.
export async function getSessioneDaRiprendere(oggi: string): Promise<{ id: string; nome: string } | null> {
  const { data, error } = await createAdminClient()
    .from("sessioni")
    .select("id, schede!inner(nome), sessioni_log!inner(id)")
    .eq("data", oggi)
    .is("durata_min", null)
    .is("sensazione", null)
    .limit(1, { referencedTable: "sessioni_log" })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return { id: data.id as string, nome: (data.schede as unknown as { nome: string }).nome };
}

const COLONNE_SESSIONE_ELENCO = "id, data, scheda_id, durata_min, sensazione, note";

// Senza `scheda_snapshot`: è un JSON per sessione, inutile negli elenchi e finiva
// nel payload verso il client (la sessione singola usa getSessione).
export async function getSessioni(): Promise<SessioneElenco[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("sessioni")
    .select(COLONNE_SESSIONE_ELENCO)
    .order("data", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Solo gli allenamenti davvero fatti: per "fatto oggi", settimana, serie e riepiloghi.
// Lo Storico usa getSessioni(), dove le sessioni vuote si possono vedere e togliere.
export async function getSessioniFatte(): Promise<SessioneElenco[]> {
  const { data, error } = await createAdminClient()
    .from("sessioni")
    .select(`${COLONNE_SESSIONE_ELENCO}, sessioni_log(count), schede(tipo)`)
    .order("data", { ascending: false });
  if (error) throw new Error(error.message);
  const righe = (data ?? []) as unknown as (SessioneElenco & { sessioni_log: { count: number }[]; schede: { tipo: TipoScheda } | null })[];
  // Viso e meditazione non sono allenamenti: non contano per settimana, serie e riepiloghi.
  const fuori = (t?: TipoScheda) => t === "viso" || t === "meditazione";
  return righe.flatMap(({ sessioni_log, schede, ...x }) => (!fuori(schede?.tipo) && sessioneFatta({ ...x, serie: sessioni_log[0]?.count ?? 0 }) ? [x] : []));
}

export async function getSessione(id: string): Promise<Sessione | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("sessioni").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}

export type LogConNome = {
  sessione_id: string;
  esercizio_nome: string;
  tipo_metrica: import("./types").TipoMetrica;
  rip_effettive: number | null;
  peso_effettivo: number | null;
  tempo_effettivo_sec: number | null;
};

// Niente vista dedicata: sessioni/log/scheda_esercizi/esercizi restano le
// uniche fonti, il join nome-esercizio -> log si fa qui in JS (volume
// ridotto, più semplice da far evolvere quando cambiano le colonne della
// tabella progressi rispetto a mantenere una vista SQL).
export async function getUltimeSessioniConLog(
  limit = 30
): Promise<{ sessioni: SessioneElenco[]; log: LogConNome[] }> {
  const admin = createAdminClient();
  const { data: sessioniData, error: sessioniErr } = await admin
    .from("sessioni")
    .select("*")
    .order("data", { ascending: false })
    .limit(limit);
  if (sessioniErr) throw new Error(sessioniErr.message);

  const sessioni = sessioniData ?? [];
  if (sessioni.length === 0) return { sessioni: [], log: [] };

  const ids = sessioni.map((s) => s.id);
  const [logRes, schedaEsRes, eserciziRes] = await Promise.all([
    leggiAPagine((da, a) => admin.from("sessioni_log").select("*").in("sessione_id", ids).order("id").range(da, a)),
    admin.from("scheda_esercizi").select("id, esercizio_id"),
    admin.from("esercizi").select("id, nome, tipo_metrica"),
  ]);
  if (logRes.error) throw new Error(logRes.error.message);
  if (schedaEsRes.error) throw new Error(schedaEsRes.error.message);
  if (eserciziRes.error) throw new Error(eserciziRes.error.message);

  const schedaEsercizioToEsercizio = new Map<string, string>(
    (schedaEsRes.data ?? []).map((r) => [r.id as string, r.esercizio_id as string])
  );
  const eserciziMap = new Map<string, { nome: string; tipo_metrica: string }>(
    (eserciziRes.data ?? []).map((e) => [e.id as string, { nome: e.nome, tipo_metrica: e.tipo_metrica }])
  );
  // Snapshot per sessione (storicità): se la sessione ha uno snapshot, il
  // nome/metrica dell'esercizio per quella riga vengono da lì, non dal
  // catalogo/scheda live che potrebbe essere cambiato nel frattempo.
  const snapshotPerSessione = new Map<string, Map<string, SchedaEsercizioConNome>>();
  for (const s of sessioni) {
    if (!s.scheda_snapshot) continue;
    const righeSnapshot: SchedaEsercizioConNome[] = s.scheda_snapshot;
    snapshotPerSessione.set(s.id, new Map(righeSnapshot.map((r) => [r.id, r])));
  }

  const log: LogConNome[] = [];
  for (const row of logRes.data ?? []) {
    const snap = snapshotPerSessione.get(row.sessione_id)?.get(row.scheda_esercizio_id);
    if (snap) {
      log.push({
        sessione_id: row.sessione_id,
        esercizio_nome: snap.esercizio_nome,
        tipo_metrica: snap.tipo_metrica,
        rip_effettive: row.rip_effettive,
        peso_effettivo: toNumber(row.peso_effettivo),
        tempo_effettivo_sec: row.tempo_effettivo_sec,
      });
      continue;
    }
    const esercizioId = schedaEsercizioToEsercizio.get(row.scheda_esercizio_id);
    const esercizio = esercizioId ? eserciziMap.get(esercizioId) : undefined;
    if (!esercizio) continue;
    log.push({
      sessione_id: row.sessione_id,
      esercizio_nome: esercizio.nome,
      tipo_metrica: esercizio.tipo_metrica as LogConNome["tipo_metrica"],
      rip_effettive: row.rip_effettive,
      peso_effettivo: toNumber(row.peso_effettivo),
      tempo_effettivo_sec: row.tempo_effettivo_sec,
    });
  }

  // Lo snapshot serve solo qui sopra: non va serializzato verso il client.
  const sessioniElenco: SessioneElenco[] = sessioni.map((s) => ({
    id: s.id,
    data: s.data,
    scheda_id: s.scheda_id,
    durata_min: s.durata_min,
    sensazione: s.sensazione,
    note: s.note,
  }));
  return { sessioni: sessioniElenco, log };
}

export async function getLogPerSessione(sessioneId: string): Promise<SessioneLog[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("sessioni_log")
    .select("*")
    .eq("sessione_id", sessioneId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({ ...row, peso_effettivo: toNumber(row.peso_effettivo) }));
}

export type SessioneLogConNome = SessioneLog & {
  esercizio_nome: string;
  tipo_metrica: TipoMetrica;
  blocco: string;
  ordine: number;
};

// Dettaglio di una sessione passata (gestione storico): stesso join di
// getUltimeSessioniConLog ma per una sola sessione e con l'id di riga
// preservato, necessario per poter modificare/eliminare la singola serie.
// Risolve nome/blocco/ordine/metrica dallo snapshot della sessione quando
// presente (storicità: una scheda modificata dopo non altera sessioni già
// registrate), col join live come fallback per le sessioni pre-snapshot.
export async function getLogPerSessioneConNome(sessione: Sessione): Promise<SessioneLogConNome[]> {
  const admin = createAdminClient();
  const snapshotMap = new Map((sessione.scheda_snapshot ?? []).map((r) => [r.id, r]));

  const [logRes, schedaEsRes, eserciziRes] = await Promise.all([
    admin.from("sessioni_log").select("*").eq("sessione_id", sessione.id),
    snapshotMap.size > 0
      ? Promise.resolve({ data: [], error: null })
      : admin.from("scheda_esercizi").select("id, esercizio_id, blocco, ordine"),
    snapshotMap.size > 0
      ? Promise.resolve({ data: [], error: null })
      : admin.from("esercizi").select("id, nome, tipo_metrica"),
  ]);
  if (logRes.error) throw new Error(logRes.error.message);
  if (schedaEsRes.error) throw new Error(schedaEsRes.error.message);
  if (eserciziRes.error) throw new Error(eserciziRes.error.message);

  const schedaEsMap = new Map(
    (schedaEsRes.data ?? []).map((r) => [
      r.id as string,
      r as { esercizio_id: string; blocco: string; ordine: number },
    ])
  );
  const eserciziMap = new Map(
    (eserciziRes.data ?? []).map((e) => [e.id as string, e as { nome: string; tipo_metrica: string }])
  );

  const righe = (logRes.data ?? []).map((row) => {
    const snap = snapshotMap.get(row.scheda_esercizio_id);
    if (snap) {
      return {
        id: row.id,
        sessione_id: row.sessione_id,
        scheda_esercizio_id: row.scheda_esercizio_id,
        serie_effettive: row.serie_effettive,
        rip_effettive: row.rip_effettive,
        peso_effettivo: toNumber(row.peso_effettivo),
        tempo_effettivo_sec: row.tempo_effettivo_sec,
        esercizio_nome: snap.esercizio_nome,
        tipo_metrica: snap.tipo_metrica,
        blocco: snap.blocco,
        ordine: snap.ordine,
      };
    }
    const schedaEs = schedaEsMap.get(row.scheda_esercizio_id);
    const esercizio = schedaEs ? eserciziMap.get(schedaEs.esercizio_id) : undefined;
    return {
      id: row.id,
      sessione_id: row.sessione_id,
      scheda_esercizio_id: row.scheda_esercizio_id,
      serie_effettive: row.serie_effettive,
      rip_effettive: row.rip_effettive,
      peso_effettivo: toNumber(row.peso_effettivo),
      tempo_effettivo_sec: row.tempo_effettivo_sec,
      esercizio_nome: esercizio?.nome ?? "Esercizio",
      tipo_metrica: (esercizio?.tipo_metrica as TipoMetrica) ?? "serie_rip",
      blocco: schedaEs?.blocco ?? "",
      ordine: schedaEs?.ordine ?? 0,
    };
  });

  // Stesso ordine della scheda (non l'ordine di inserimento in DB, che non è
  // garantito): riflette la sequenza reale dell'allenamento svolto.
  righe.sort((a, b) => a.ordine - b.ordine);
  return righe;
}
