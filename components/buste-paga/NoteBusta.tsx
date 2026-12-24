"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { aggiungiNota, eliminaNota, type EsitoBuste } from "@/app/(private)/altro/buste-paga/actions";
import type { NotaAutomatica } from "@/lib/buste-paga/kpi";
import type { Busta, NotaBusta } from "@/lib/buste-paga/tipi";
import { ERRORE_RETE } from "@/lib/messaggio-errore";

export function NoteBusta({ busta, automatiche, mie }: { busta: Busta; automatiche: NotaAutomatica[]; mie: NotaBusta[] }) {
  const router = useRouter();
  const [testo, setTesto] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  async function esegui(fn: () => Promise<EsitoBuste>, fatto?: () => void) {
    setInCorso(true);
    setErrore(null);
    try {
      const esito = await fn();
      if (esito.error) return setErrore(esito.error);
      fatto?.();
      router.refresh();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setInCorso(false);
    }
  }

  return (
    <section data-fb-area="altro.buste-paga.note" className="flex flex-col gap-3">
      <h2 className="text-[22px]">Note</h2>
      <div className="card flex flex-col gap-3 p-4">
        <ul className="flex flex-col divide-y divide-[var(--app-hairline)]">
          {automatiche.map((n, i) => (
            <li key={i} className="py-3 text-[15px] first:pt-0">
              <p className="font-semibold">{n.titolo}</p>
              <p className="importo text-muted">{n.testo}</p>
            </li>
          ))}
          {mie.map((n) => (
            <li key={n.id} data-fb-entita={`nota-busta:${n.id}`} className="flex items-start gap-3 py-3 text-[15px] first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">La tua nota</p>
                <p className="importo break-words whitespace-pre-wrap text-muted">{n.testo}</p>
              </div>
              <button
                type="button"
                disabled={inCorso}
                aria-label="Elimina la tua nota"
                className="-my-2 min-h-11 px-1 text-spesa"
                onClick={() => {
                  if (window.confirm("Eliminare questa nota?")) void esegui(() => eliminaNota(n.id));
                }}
              >
                Elimina
              </button>
            </li>
          ))}
          {automatiche.length + mie.length === 0 && <li className="text-[15px] text-muted">Niente da segnalare: i conti tornano.</li>}
        </ul>
        <form
          className="flex gap-2"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (testo.trim()) void esegui(() => aggiungiNota(busta.mese, busta.tipo, testo), () => setTesto(""));
          }}
        >
          <input value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={500} placeholder="Aggiungi una nota" aria-label="Aggiungi una nota" className="field-input min-h-11 min-w-0 flex-1 bg-background" />
          <button type="submit" className="btn-primary min-h-11 shrink-0" disabled={inCorso || !testo.trim()}>
            Aggiungi
          </button>
        </form>
        {errore && (
          <p className="text-sm text-spesa" role="alert">
            {errore}
          </p>
        )}
      </div>
    </section>
  );
}
