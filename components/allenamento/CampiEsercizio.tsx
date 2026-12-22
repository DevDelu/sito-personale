"use client";

import { useState } from "react";
import { campiVisibili, valoreCampo, type CampoNumerico } from "@/lib/allenamento/campi-scheda";
import type { SchedaEsercizioConNome } from "@/lib/allenamento/types";

// Valori dell'esercizio modificabili nella riga: si scrive e si passa oltre, il
// salvataggio parte uscendo dal campo o con Invio. Solo i campi che servono.
export function CampiEsercizio({
  riga,
  onSalva,
}: {
  riga: SchedaEsercizioConNome;
  onSalva: (modifica: Partial<Record<CampoNumerico, number | null>>) => Promise<void>;
}) {
  // La bozza vale finché il dato salvato è quello da cui era partita: quando
  // arriva il valore nuovo (da qui o da "Altre opzioni") comanda quello.
  const [bozze, setBozze] = useState<Partial<Record<CampoNumerico, { testo: string; base: number | null }>>>({});
  const [errato, setErrato] = useState<CampoNumerico | null>(null);

  async function salva(campo: CampoNumerico) {
    const b = bozze[campo];
    if (!b || b.base !== riga[campo]) return;
    const valore = valoreCampo(b.testo, campo);
    if (valore === undefined) return setErrato(campo);
    setErrato(null);
    if (valore === riga[campo]) return;
    try {
      await onSalva({ [campo]: valore });
    } catch {
      setErrato(campo);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
      {campiVisibili(riga).map((c) => {
        const b = bozze[c.campo];
        const testo = b && b.base === riga[c.campo] ? b.testo : (riga[c.campo]?.toString().replace(".", ",") ?? "");
        return (
          <label key={c.campo} className="flex flex-col gap-1">
            <span className="text-[12px] text-muted">{c.etichetta}</span>
            <span className="flex items-center gap-1">
              <input
                value={testo}
                inputMode={c.campo === "target_peso" ? "decimal" : "numeric"}
                placeholder="–"
                aria-label={`${c.etichetta} di ${riga.esercizio_nome}`}
                aria-invalid={errato === c.campo}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setBozze((p) => ({ ...p, [c.campo]: { testo: e.target.value, base: riga[c.campo] } }))}
                onBlur={() => void salva(c.campo)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className={`field-input font-figures !w-[62px] !px-1 max-md:!w-[56px] text-center ${errato === c.campo ? "!border-spesa" : ""}`}
              />
              {c.unita && <span className="text-[13px] text-muted">{c.unita}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
