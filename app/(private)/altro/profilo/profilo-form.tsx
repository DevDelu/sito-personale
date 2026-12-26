"use client";

import { useState } from "react";
import { useModulo } from "@/hooks/useModulo";
import { BarraConferma } from "@/components/ui/Comandi";
import { SegmentedPicker } from "@/components/ui/SegmentedControl";
import { ATTIVITA, FASI, PERCENTUALI, PERCENTUALE_INIZIALE, calcolaObiettivo } from "@/lib/alimentazione/obiettivo";
import type { FaseObiettivo, LivelloAttivita, Sesso } from "@/lib/alimentazione/types";
import { mostraToast } from "@/lib/toast/bus";
import { aggiornaProfilo, type SalvaProfiloState } from "./actions";

async function salva(precedente: SalvaProfiloState, dati: FormData): Promise<SalvaProfiloState> {
  const esito = await aggiornaProfilo(precedente, dati);
  if (!esito?.error) mostraToast({ testo: "Profilo aggiornato" });
  return esito;
}

export function ProfiloForm(props: {
  altezza: number | null;
  eta: number | null;
  sesso: Sesso | null;
  pesoKg: number | null;
  attivita: LivelloAttivita;
  fase: FaseObiettivo;
  percentuale: number;
}) {
  const { sesso, pesoKg } = props;
  const [altezza, setAltezza] = useState(props.altezza?.toLocaleString("it-IT") ?? "");
  const [eta, setEta] = useState(props.eta?.toString() ?? "");
  const [attivita, setAttivita] = useState(props.attivita);
  const [fase, setFase] = useState(props.fase);
  const [percentuale, setPercentuale] = useState(PERCENTUALI.includes(props.percentuale) ? props.percentuale : PERCENTUALE_INIZIALE);
  const { state, pending, formProps } = useModulo<SalvaProfiloState>(salva);

  const altezzaCm = Number(altezza.trim().replace(",", "."));
  const anni = Number(eta.trim());
  const kcal =
    sesso && pesoKg && altezzaCm >= 100 && altezzaCm <= 250 && anni >= 1 && anni <= 120
      ? calcolaObiettivo({ pesoKg, altezzaCm, eta: anni, sesso, attivita, fase, percentuale }).targetKcal
      : null;

  return (
    <form {...formProps} className="flex w-full max-w-lg flex-col gap-4">
      <div className="card grid grid-cols-2 gap-4 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Altezza (cm)</span>
          {/* type="text": con "number" la virgola italiana svuota il campo. */}
          <input name="altezza_cm" type="text" inputMode="decimal" autoComplete="off" required value={altezza} onChange={(e) => setAltezza(e.target.value)} className="field-input bg-background" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Età</span>
          <input name="eta" type="text" inputMode="numeric" autoComplete="off" required value={eta} onChange={(e) => setEta(e.target.value)} className="field-input bg-background" />
        </label>
      </div>

      <fieldset className="card flex flex-col p-4">
        <legend className="sr-only">Quanto ti alleni</legend>
        <span aria-hidden="true" className="pb-1 text-sm font-medium text-muted">
          Quanto ti alleni
        </span>
        {ATTIVITA.map((a) => (
          <label key={a.valore} className="flex min-h-[52px] cursor-pointer items-center gap-3 border-b border-[var(--app-hairline)] last:border-b-0">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[17px]">{a.nome}</span>
              <span className="text-[13px] text-muted">{a.sotto}</span>
            </span>
            <input
              type="radio"
              name="attivita"
              value={a.valore}
              checked={attivita === a.valore}
              onChange={() => setAttivita(a.valore)}
              className="h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
          </label>
        ))}
      </fieldset>

      <div className="card flex flex-col gap-3 p-4">
        <span className="text-sm font-medium text-muted">Obiettivo</span>
        <SegmentedPicker label="Obiettivo" items={FASI} value={fase} onChange={setFase} />
        {fase !== "mantenimento" && (
          <SegmentedPicker
            label={fase === "surplus" ? "Quante kcal in più" : "Quante kcal in meno"}
            items={PERCENTUALI.map((p) => ({ value: String(p), label: `${fase === "surplus" ? "+" : "−"}${p}%` }))}
            value={String(percentuale)}
            onChange={(p) => setPercentuale(Number(p))}
          />
        )}
        <input type="hidden" name="fase" value={fase} />
        <input type="hidden" name="percentuale" value={percentuale} />
        <p aria-live="polite" className="text-[15px] text-muted">
          {kcal ? (
            <>
              <span className="font-figures text-2xl font-semibold text-foreground">{kcal.toLocaleString("it-IT")}</span> kcal al giorno
            </>
          ) : pesoKg ? (
            "Completa i dati per vedere le kcal."
          ) : (
            "Segna il peso in Alimentazione per vedere le kcal."
          )}
        </p>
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
