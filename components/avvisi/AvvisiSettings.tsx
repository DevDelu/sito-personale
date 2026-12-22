"use client";

import { useState } from "react";
import { salvaAvvisi } from "@/app/(private)/impostazioni/actions";
import { ANTICIPI, AVVISI, SOGLIE, type ImpostazioniAvvisi } from "@/lib/avvisi/tipi";

// Interruttori degli avvisi: ogni tocco salva subito, se fallisce torna indietro.
export function AvvisiSettings({ iniziali }: { iniziali: ImpostazioniAvvisi }) {
  const [stato, setStato] = useState(iniziali);
  const [errore, setErrore] = useState("");

  async function cambia(modifica: Partial<ImpostazioniAvvisi>) {
    const prima = Object.fromEntries(Object.keys(modifica).map((k) => [k, stato[k as keyof ImpostazioniAvvisi]]));
    setStato((s) => ({ ...s, ...modifica }));
    const r = await salvaAvvisi(modifica);
    if (r.error) setStato((s) => ({ ...s, ...prima }));
    setErrore(r.error ?? "");
  }

  return (
    <div className="flex flex-col">
      {AVVISI.map((a) => (
        <div key={a.chiave} className="border-b border-[var(--app-hairline)] py-2 pr-4 last:border-b-0">
          <label className="flex min-h-[44px] items-center justify-between gap-3">
            <span>
              <span className="block text-[17px]">{a.etichetta}</span>
              <span className="block text-[13px] text-muted">{a.nota}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--app-velo-forte)] transition-colors before:block before:h-6 before:w-6 before:translate-x-0.5 before:rounded-full before:bg-white before:transition-transform checked:bg-[#c2405c] checked:before:translate-x-[1.375rem]"
              checked={stato[a.chiave]}
              onChange={() => cambia({ [a.chiave]: !stato[a.chiave] })}
            />
          </label>
          {a.chiave === "eventi" && stato.eventi && (
            <select
              aria-label="Quanto prima dell'evento"
              className="field-input mt-2 mb-1 max-w-[260px]"
              value={stato.anticipo_min}
              onChange={(e) => cambia({ anticipo_min: Number(e.target.value) })}
            >
              {ANTICIPI.map((x) => (
                <option key={x.minuti} value={x.minuti}>
                  {x.etichetta}
                </option>
              ))}
            </select>
          )}
          {a.chiave === "prezzi" && stato.prezzi && (
            <select
              aria-label="Da quale variazione avvisare"
              className="field-input mt-2 mb-1 max-w-[260px]"
              value={stato.soglia_pct}
              onChange={(e) => cambia({ soglia_pct: Number(e.target.value) })}
            >
              {SOGLIE.map((x) => (
                <option key={x} value={x}>
                  Dal {x}% in un giorno
                </option>
              ))}
            </select>
          )}
        </div>
      ))}
      {errore && (
        <p role="status" className="py-2 text-[13px] text-spesa">
          {errore}
        </p>
      )}
    </div>
  );
}
