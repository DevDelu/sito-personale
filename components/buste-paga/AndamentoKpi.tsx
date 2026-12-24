"use client";

import { useState } from "react";
import { TestataFoglio } from "@/components/ui/Comandi";
import { Sheet } from "@/components/ui/Sheet";
import type { Busta } from "@/lib/buste-paga/tipi";
import { chiave, titoloBusta } from "./testi";

export type Serie = { titolo: string; valore: (b: Busta) => number | null; formato: (n: number) => string; importo: boolean };

export function AndamentoKpi({ serie, buste, scelta, onClose }: { serie: Serie; buste: Busta[]; scelta: Busta; onClose: () => void }) {
  const punti = buste.flatMap((b) => {
    const v = serie.valore(b);
    return v === null ? [] : [{ b, v }];
  });
  const [attiva, setAttiva] = useState(chiave(scelta));
  const letto = punti.find((p) => chiave(p.b) === attiva) ?? punti.at(-1);
  const massimo = Math.max(1, ...punti.map((p) => p.v));

  return (
    <Sheet onClose={onClose} area="altro.buste-paga.andamento" className="p-5">
      <TestataFoglio titolo={serie.titolo} onIndietro={onClose} />
      {letto && (
        <div className="flex flex-col gap-1 pt-3">
          <p className="text-[13px] text-muted">{titoloBusta(letto.b)}</p>
          <p aria-live="polite" className={`text-[36px] leading-tight tabular-nums ${serie.importo ? "importo" : ""}`} style={{ fontFamily: "var(--app-serif)" }}>
            {serie.formato(letto.v)}
          </p>
          <div className={`mt-4 flex h-[170px] gap-[3px] ${serie.importo ? "importo" : ""}`}>
            {punti.map((p) => {
              const accesa = p === letto;
              return (
                <button
                  key={chiave(p.b)}
                  type="button"
                  aria-pressed={accesa}
                  aria-label={titoloBusta(p.b)}
                  onClick={() => setAttiva(chiave(p.b))}
                  className="relative h-full min-w-0 flex-1"
                >
                  <span className={`absolute inset-x-0 bottom-0 rounded-t-[5px] rounded-b-[2px] bg-accent ${accesa ? "" : "opacity-35"}`} style={{ height: `${Math.max(2, (p.v / massimo) * 100)}%` }} />
                </button>
              );
            })}
          </div>
          <p className="flex justify-between text-[13px] text-muted" aria-hidden="true">
            <span>{titoloBusta(punti[0].b)}</span>
            {punti.length > 1 && <span>{titoloBusta(punti.at(-1)!.b)}</span>}
          </p>
          <p className="pt-2 text-[13px] text-muted">Tocca una colonna per leggere il mese.</p>
        </div>
      )}
    </Sheet>
  );
}
