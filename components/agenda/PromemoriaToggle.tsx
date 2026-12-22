"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useAgendaMutations } from "@/hooks/useAgendaMutations";
import { mostraToast } from "@/lib/toast/bus";

// Interruttore compatto per la notifica "Buongiorno" con gli impegni di oggi
// (app/api/agenda/note-reminder/route.ts): icona sola, stato dato dal colore.
export function PromemoriaToggle({ attivoIniziale }: { attivoIniziale: boolean }) {
  const router = useRouter();
  const { impostaPromemoriaNote } = useAgendaMutations();
  const [attivo, setAttivo] = useState(attivoIniziale);
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    const nuovo = !attivo;
    try {
      await impostaPromemoriaNote(nuovo);
      setAttivo(nuovo);
      // Su telefono non c'è il tooltip: la sola icona non dice cosa è cambiato.
      mostraToast({ testo: nuovo ? "Riepilogo del mattino attivo" : "Riepilogo del mattino disattivato" });
      router.refresh();
    } catch {
      // Lo stato locale non cambia: si può riprovare.
      mostraToast({ testo: "Promemoria non salvato, riprova" });
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-label={attivo ? "Disattiva il riepilogo del mattino" : "Attiva il riepilogo del mattino"}
      title={attivo ? "Riepilogo del mattino attivo" : "Riepilogo del mattino disattivato"}
      className="btn-icon"
    >
      {attivo ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5 text-muted" />}
    </button>
  );
}
