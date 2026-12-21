import { rifiutaSeNonOwner } from "@/lib/assistente/accesso";
import { completaInStreaming, ErroreGroq, LimiteGroq } from "@/lib/assistente/groq";
import { limiteCondiviso } from "@/lib/rate-limit-condiviso";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  contestoAggiuntivo,
  istruzioniMigliora,
  istruzioniRifinitura,
  type Persona,
  type Progetto,
} from "@/lib/prompt-builder/modello";
import { progettoPerId } from "@/lib/prompt-builder/queries";
import { citaRiservati, inviabileAdAi, MESSAGGIO_RISERVATO } from "@/lib/prompt-builder/riservato";

// Rifinitura e "Migliora" del Prompt Builder con Groq gratuito, in streaming.
// Una sola chiamata, nessuna elaborazione pesante (Budget Vercel).
// Progetti riservati: il controllo è qui, sul progetto letto dal database,
// non su quello che dice il browser. Alla rifinitura arriva solo la bozza con
// i segnaposto {{MATERIALE}} e {{DOCUMENTI}}: materiale grezzo e documenti
// restano nel browser e vengono rimessi dopo.

export const maxDuration = 60;

const MAX_TESTO = 40_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Corpo = {
  modo?: unknown;
  target?: unknown;
  progettoId?: unknown;
  bozza?: unknown;
  originale?: unknown;
  motivo?: unknown;
};

const errore = (messaggio: string, status: number) => Response.json({ error: messaggio }, { status });

export async function POST(request: Request) {
  const negato = await rifiutaSeNonOwner();
  if (negato) return negato;

  const corpo = (await request.json().catch(() => null)) as Corpo | null;
  if (!corpo) return errore("Richiesta non valida.", 400);
  const modo = corpo.modo === "migliora" ? "migliora" : corpo.modo === "rifinisci" ? "rifinisci" : null;
  const target = corpo.target === "claude" ? "claude" : corpo.target === "gemini" ? "gemini" : null;
  if (!modo || !target) return errore("Richiesta non valida.", 400);
  const testo = modo === "rifinisci" ? corpo.bozza : corpo.originale;
  if (typeof testo !== "string" || !testo.trim() || testo.length > MAX_TESTO) return errore("Testo mancante o troppo lungo.", 400);
  const motivo = typeof corpo.motivo === "string" ? corpo.motivo.slice(0, 2000) : "";

  let progetto: Progetto | null = null;
  if (corpo.progettoId !== null && corpo.progettoId !== undefined && corpo.progettoId !== "") {
    if (typeof corpo.progettoId !== "string" || !UUID.test(corpo.progettoId)) return errore("Progetto non valido.", 400);
    progetto = await progettoPerId(corpo.progettoId);
    if (!progetto) return errore("Progetto non trovato.", 404);
  }
  if (!inviabileAdAi(progetto)) return errore(MESSAGGIO_RISERVATO, 403);

  const admin = createAdminClient();
  const { data: riservati } = await admin.from("pb_progetti").select("nome, cliente").eq("riservato", true);
  if (citaRiservati(testo + "\n" + motivo, (riservati ?? []) as { nome: string; cliente: string | null }[])) {
    return errore(MESSAGGIO_RISERVATO, 403);
  }

  if (!(await limiteCondiviso("prompt-builder", "owner", { max: 20, windowMs: 60_000 })).allowed) {
    return errore("Troppe richieste in poco tempo: aspetta un minuto.", 429);
  }

  let istruzioni: string;
  if (modo === "rifinisci") {
    istruzioni = istruzioniRifinitura(target) + "\n\n<bozza>\n" + testo + "\n</bozza>";
  } else {
    let persone: Persona[] = [];
    if (progetto) {
      const { data } = await admin
        .from("pb_persone")
        .select("id, progetto_id, nome, ruolo, organizzazione, rapporto, note")
        .eq("progetto_id", progetto.id);
      persone = (data ?? []) as Persona[];
    }
    istruzioni = istruzioniMigliora(target, contestoAggiuntivo(target, progetto, persone), motivo, testo);
  }

  try {
    const flusso = await completaInStreaming([{ role: "user", content: istruzioni }], request.signal);
    return new Response(flusso, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof LimiteGroq) return errore("Groq ha raggiunto il limite gratuito: ecco il prompt del modello.", 429);
    if (e instanceof ErroreGroq) return errore(e.message, 502);
    if (e instanceof Error && /GROQ_API_KEY/.test(e.message)) return errore("Manca la chiave GROQ_API_KEY su Vercel.", 503);
    return errore("Groq non ha risposto: ecco il prompt del modello.", 502);
  }
}
