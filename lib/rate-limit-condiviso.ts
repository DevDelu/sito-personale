import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "./rate-limit-finestra.ts";

// Rate limit condiviso fra tutte le istanze Vercel (tabella rate_limit,
// migration 036): quello in memoria si azzerava a ogni avvio a freddo ed era
// diverso per ogni istanza, quindi si poteva aggirare.
// La chiave salvata è un hash: IP ed email non finiscono in chiaro nel database.
// Se Supabase non risponde (o la migration non c'è ancora) si ripiega sul
// limite in memoria: il proprietario non resta mai chiuso fuori, e il login
// resta comunque protetto da Turnstile.

export type EsitoLimite = { allowed: boolean; retryAfterMs?: number };

export function chiaveLimite(prefisso: string, identita: string): string {
  return createHash("sha256").update(`${prefisso}:${identita}`).digest("hex");
}

export async function limiteCondiviso(
  prefisso: string,
  identita: string,
  opts: { max: number; windowMs: number },
): Promise<EsitoLimite> {
  const chiave = chiaveLimite(prefisso, identita);
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_conta", {
      p_chiave: chiave,
      p_max: opts.max,
      p_finestra_ms: opts.windowMs,
    });
    const riga = Array.isArray(data) ? data[0] : data;
    if (error || !riga || typeof riga.consentito !== "boolean") throw error ?? new Error("risposta vuota");
    return riga.consentito
      ? { allowed: true }
      : { allowed: false, retryAfterMs: Number(riga.riprova_tra_ms) || opts.windowMs };
  } catch (e) {
    console.warn(
      `Rate limit condiviso non disponibile (${prefisso}), uso quello in memoria.`,
      e instanceof Error ? e.message.slice(0, 80) : "errore sconosciuto",
    );
    return checkRateLimit(chiave, opts);
  }
}
