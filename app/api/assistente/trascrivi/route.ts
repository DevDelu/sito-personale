import { rifiutaSeNonOwner } from "@/lib/assistente/accesso";
import { LimiteGroq, trascrivi } from "@/lib/assistente/groq";
import { trascrizioneValida } from "@/lib/assistente/voce";
import { suggerimentoTrascrizione } from "@/lib/assistente/vocabolario";
import { nomiDiLorenzo } from "@/lib/assistente/vocabolario-dati";
import { limiteCondiviso } from "@/lib/rate-limit-condiviso";

// Solo le parole, senza risposta: mentre Lorenzo parla (parziali) e appena finisce,
// così si vedono scritte prima che l'assistente abbia pensato la risposta.
export const maxDuration = 30;

const LIMITE = { max: 40, windowMs: 60_000 };
const MAX_AUDIO_BYTES = 4_000_000;

export async function POST(request: Request) {
  const negato = await rifiutaSeNonOwner();
  if (negato) return negato;
  const [limite, form, nomi] = await Promise.all([
    limiteCondiviso("assistente-trascrivi", "owner", LIMITE),
    request.formData().catch(() => null),
    nomiDiLorenzo(),
  ]);
  if (!limite.allowed) return Response.json({ error: "Troppe richieste in poco tempo, aspetta un minuto." }, { status: 429 });
  const audio = form?.get("audio");
  if (!(audio instanceof File) || audio.size === 0) return Response.json({ error: "Richiesta non valida." }, { status: 400 });
  if (audio.size > MAX_AUDIO_BYTES) return Response.json({ error: "Audio troppo lungo." }, { status: 413 });
  try {
    const testo = await trascrivi(audio, audio.name || "voce.webm", {
      suggerimento: suggerimentoTrascrizione(nomi, String(form?.get("contesto") ?? "").slice(-300)),
      parziale: form?.get("parziale") === "1",
    });
    return Response.json({ testo: trascrizioneValida(testo) ? testo : "" });
  } catch (e) {
    if (e instanceof LimiteGroq) {
      return Response.json({ error: "Limite gratuito raggiunto per ora: riprova tra qualche minuto." }, { status: 429 });
    }
    // Un pezzo di audio incompleto può non essere leggibile: 422 e non 5xx, che
    // farebbe comparire l'invito "Qualcosa non va?".
    console.error("[assistente] trascrivi", (e as Error).message);
    const chiave = /GROQ_API_KEY/.test((e as Error).message);
    return Response.json({ error: chiave ? "Manca la chiave GROQ_API_KEY su Vercel (poi serve un Redeploy)." : "Non ho capito l'audio, riprova." }, { status: 422 });
  }
}
