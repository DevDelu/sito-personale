"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Link2, RefreshCw } from "lucide-react";
import type { IntegrazioneGoogle } from "@/lib/agenda/types";

function formatUltimoSync(iso: string | null): string {
  if (!iso) return "mai";
  return new Date(iso).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Sync solo on-demand (nessun webhook realtime, fuori scope per questa
// consegna): il pulsante "Sincronizza ora" è l'unico modo per far girare
// pull+push. In modalità Testing (user type External) il refresh token
// Google scade dopo 7 giorni: se la sync fallisce con reauth_required, va
// mostrato "Riconnetti Google" invece di fallire silenziosamente.
export function SyncStatusBadge({ integrazione }: { integrazione: IntegrazioneGoogle | null }) {
  const router = useRouter();
  const [sincronizzando, setSincronizzando] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  const stato = integrazione?.stato ?? "non_connesso";

  async function sincronizza() {
    setSincronizzando(true);
    setErrore(null);
    try {
      const res = await fetch("/api/agenda/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        if (json.reauth_required) {
          // La route ha già aggiornato `integrazione_google.stato` a "scaduto"
          // lato server: risincronizza il badge con quella verità invece di
          // lasciare `stato` (prop, invariata dall'ultimo render) su
          // "connesso" mentre sotto compare un errore di scadenza — le due
          // fonti finivano per contraddirsi a video.
          router.refresh();
        } else {
          setErrore(json.error ?? "Sincronizzazione fallita.");
        }
        return;
      }
      router.refresh();
    } catch {
      setErrore("Sincronizzazione fallita.");
    } finally {
      setSincronizzando(false);
    }
  }

  // Stato "connesso" (il caso di ogni giorno): niente più una card a piena
  // larghezza sempre visibile, solo un pallino di stato + un'icona per
  // risincronizzare, con i dettagli (ultima sync) nel title/tooltip invece
  // che scritti in chiaro. Gli stati che richiedono un'azione (scaduto/non
  // connesso) restano invece testuali e ben visibili, perché lì l'utente
  // deve effettivamente fare qualcosa.
  if (stato === "connesso") {
    return (
      <div className="flex items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-entrata"
          title={`Google collegato · ultima sync ${formatUltimoSync(integrazione?.ultimo_sync ?? null)}`}
        />
        <button
          type="button"
          onClick={sincronizza}
          disabled={sincronizzando}
          aria-label="Sincronizza ora"
          title={`Sincronizza ora · ultima sync ${formatUltimoSync(integrazione?.ultimo_sync ?? null)}`}
          className="btn-icon"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${sincronizzando ? "animate-spin" : ""}`} />
        </button>
        {errore && (
          <p className="text-xs text-spesa" role="alert">
            {errore}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Su telefono sta nella barra del titolo (48px): resta solo il pulsante. */}
      <div className="hidden items-center gap-1.5 text-xs md:flex">
        {stato === "scaduto" ? (
          <>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-spesa" />
            <span className="text-spesa">Google scaduto</span>
          </>
        ) : (
          <>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted/50" />
            <span className="text-muted">Google non collegato</span>
          </>
        )}
      </div>
      <Link
        prefetch={false} // è una route API: senza, Next la richiede da solo in anticipo
        href="/api/agenda/auth/google"
        aria-label={stato === "scaduto" ? "Riconnetti Google: collegamento scaduto" : "Connetti Google"}
        className="btn-secondary flex min-h-11 items-center gap-1.5 !px-2.5 !py-1 text-xs md:min-h-0"
      >
        <Link2 className="h-3 w-3" />
        {stato === "scaduto" ? "Riconnetti" : "Connetti"}
      </Link>
      {errore && (
        <p className="w-full text-xs text-spesa" role="alert">
          {errore}
        </p>
      )}
    </div>
  );
}
