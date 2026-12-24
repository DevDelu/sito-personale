"use client";

import { useModulo } from "@/hooks/useModulo";
import { BarraConferma } from "@/components/ui/Comandi";
import { mostraToast } from "@/lib/toast/bus";
import { aggiornaProfilo, type SalvaProfiloState } from "./actions";

async function salva(precedente: SalvaProfiloState, dati: FormData): Promise<SalvaProfiloState> {
  const esito = await aggiornaProfilo(precedente, dati);
  if (!esito?.error) mostraToast({ testo: "Profilo aggiornato" });
  return esito;
}

export function ProfiloForm({ altezza, eta }: { altezza: number | null; eta: number | null }) {
  const { state, pending, formProps } = useModulo<SalvaProfiloState>(salva);

  return (
    <form {...formProps} className="flex w-full max-w-lg flex-col gap-4">
      <div className="card grid grid-cols-2 gap-4 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Altezza (cm)</span>
          {/* type="text": con "number" la virgola italiana svuota il campo. */}
          <input name="altezza_cm" type="text" inputMode="decimal" autoComplete="off" required defaultValue={altezza?.toLocaleString("it-IT") ?? ""} className="field-input bg-background" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Età</span>
          <input name="eta" type="text" inputMode="numeric" autoComplete="off" required defaultValue={eta ?? ""} className="field-input bg-background" />
        </label>
      </div>
      {state?.error && (
        <p className="text-sm text-spesa" role="alert">
          {state.error}
        </p>
      )}
      <BarraConferma>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Salvataggio..." : "Salva"}
        </button>
      </BarraConferma>
    </form>
  );
}
