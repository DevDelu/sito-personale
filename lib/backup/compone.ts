// Composizione pura del backup: quali tabelle entrano, quali no, e la forma del file.
// Nessun accesso al database qui (così si testa senza Supabase).

export const TABELLE_BACKUP = [
  "spese",
  "categorie",
  "depositi",
  "transazioni",
  "assets",
  "portfolio_snapshot",
  "manual_price_snapshots",
  "my_collection",
  // Nome, numero e immagine delle carte: senza, la collezione ripristinata è anonima.
  "fusion_world_cards",
  // Testi originali dei feedback: non esistono altrove.
  "feedback",
  "feedback_eventi",
  "prezzi_storico",
  "eventi",
  "note_giorno",
  "impegni_fissi",
  "agenda_impostazioni",
  "pasti",
  "alimenti",
  "template_pasti",
  "peso_corporeo",
  "profilo_nutrizionale",
  "esercizi",
  "schede",
  "scheda_esercizi",
  "sessioni",
  "sessioni_log",
  // Prompt Builder: contesti di lavoro scritti a mano (la cronologia no, è rigenerabile).
  "pb_progetti",
  "pb_persone",
  "pb_documenti",
  "pb_profilo",
  // Regole di categorizzazione scritte dall'app.
  "regole_categorie",
  "pagamenti_attesi",
  "ricorrenti_correzioni",
  "budget_spese",
  "obiettivi",
  "obiettivi_tappe",
  "diario",
  "acqua_giorni",
  "creatina_giorni",
  "integratori_giorni",
  "salute_giorni",
  "promemoria_pasti",
  "compleanni",
  "avvisi_impostazioni",
  "buste_paga",
  "buste_paga_note",
] as const;

// Mai nel backup: credenziali e dati di altri utenti.
export const TABELLE_ESCLUSE = [
  // Calendario della borsa di New York: lo riscrive la migration 045.
  "borsa_usa_giorni",
  "integrazione_google",
  "garmin_collegamento",
  "push_subscriptions",
  "profiles",
  "quiz_attempts",
  "quiz_questions",
  // Prezzi di mercato reimportabili e potenzialmente molto grandi (la risposta
  // di una funzione Vercel ha un limite di peso).
  "prices",
  // Dati temporanei dell'assistente.
  "assistente_bozze",
  "assistente_storia",
  "telegram_update_visti",
  // Contatori del rate limit: durano un minuto, nessun valore da salvare.
  "rate_limit",
  // Registro degli avvisi già partiti e chiave con cui Supabase chiama Radar.
  "avvisi_inviati",
  "avvisi_chiave",
  "pb_cronologia",
] as const;

export type RigheTabella = { tabella: string; righe: unknown[] | null; errore?: string };

export type Backup = {
  versione: 1;
  generato_il: string;
  tabelle: Record<string, unknown[]>;
  non_disponibili: Record<string, string>;
};

export function componiBackup(risultati: RigheTabella[], adesso: Date): Backup {
  const tabelle: Record<string, unknown[]> = {};
  const non_disponibili: Record<string, string> = {};
  for (const r of risultati) {
    if ((TABELLE_ESCLUSE as readonly string[]).includes(r.tabella)) continue;
    if (r.errore || !r.righe) non_disponibili[r.tabella] = r.errore ?? "nessun dato";
    else tabelle[r.tabella] = r.righe;
  }
  return { versione: 1, generato_il: adesso.toISOString(), tabelle, non_disponibili };
}

export function nomeFileBackup(adesso: Date): string {
  return `radar-backup-${adesso.toISOString().slice(0, 10)}.json`;
}
