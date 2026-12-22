"use client";

import { useState } from "react";
import { salvaPromemoriaPasto } from "@/app/(private)/impostazioni/actions";
import { MOMENTI_PROMEMORIA, type MomentoPromemoria } from "@/lib/alimentazione/pasto-assistente";

// Interruttori dei promemoria dei pasti: la notifica parte solo se quel pasto
// non è ancora registrato.
export function PromemoriaPasti({ attivi }: { attivi: Record<MomentoPromemoria, boolean> }) {
  const [stato, setStato] = useState(attivi);
  const [errore, setErrore] = useState("");

  async function cambia(m: MomentoPromemoria) {
    const nuovo = !stato[m];
    setStato((s) => ({ ...s, [m]: nuovo }));
    const r = await salvaPromemoriaPasto(m, nuovo);
    if (r.error) {
      setStato((s) => ({ ...s, [m]: !nuovo }));
      setErrore(r.error);
    } else setErrore("");
  }

  return (
    <div className="flex flex-col">
      {MOMENTI_PROMEMORIA.map((m) => (
        <label key={m.momento} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-[var(--app-hairline)] py-2 pr-4 last:border-b-0">
          <span>
            <span className="block text-[17px]">{m.etichetta}</span>
            <span className="block text-[13px] text-muted">alle {m.orario}, solo se non l&apos;hai già registrato</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--app-velo-forte)] transition-colors before:block before:h-6 before:w-6 before:translate-x-0.5 before:rounded-full before:bg-white before:transition-transform checked:bg-[#c2405c] checked:before:translate-x-[1.375rem]"
            checked={stato[m.momento]}
            onChange={() => cambia(m.momento)}
          />
        </label>
      ))}
      {errore && <p role="status" className="py-2 text-[13px] text-spesa">{errore}</p>}
    </div>
  );
}
