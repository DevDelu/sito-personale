"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { cercaEsercizi, stessoNome } from "@/lib/allenamento/campi-scheda";
import { Figura } from "./Figura";
import type { Esercizio, TipoMetrica } from "@/lib/allenamento/types";

const METRICHE: { value: TipoMetrica; label: string }[] = [
  { value: "serie_rip", label: "A ripetizioni" },
  { value: "serie_rip_peso", label: "Con i pesi" },
  { value: "tempo", label: "A tempo" },
];

export type SceltaEsercizio = { esercizio: Esercizio } | { nuovo: string; metrica: TipoMetrica };

// Aggiunge un esercizio cercandolo per nome: un tocco e finisce nel blocco. Se
// non esiste si crea lì, scegliendo solo come si misura.
export function CercaEsercizio({
  catalogo,
  blocco,
  pending,
  onScegli,
  autoFocus,
}: {
  catalogo: Esercizio[];
  blocco: string;
  pending: boolean;
  onScegli: (scelta: SceltaEsercizio) => Promise<void>;
  autoFocus?: boolean;
}) {
  const [testo, setTesto] = useState("");
  const [aperto, setAperto] = useState(false);
  const nome = testo.trim();
  const trovati = cercaEsercizi(catalogo, testo);
  const esiste = catalogo.some((e) => stessoNome(e.nome, nome));

  async function scegli(s: SceltaEsercizio) {
    try {
      await onScegli(s);
      setTesto("");
      setAperto(false);
    } catch {
      // L'errore lo mostra la pagina: il testo resta per riprovare.
    }
  }

  return (
    <div
      className="flex flex-col gap-2"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setAperto(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setAperto(false);
      }}
    >
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          autoFocus={autoFocus}
          value={testo}
          onChange={(e) => {
            setTesto(e.target.value);
            setAperto(true);
          }}
          onFocus={() => setAperto(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && nome && trovati[0]) {
              e.preventDefault();
              void scegli({ esercizio: trovati[0] });
            }
          }}
          aria-label={`Aggiungi un esercizio a ${blocco}`}
          placeholder="Aggiungi un esercizio: scrivi il nome"
          className="field-input w-full !pl-9"
        />
      </label>
      {aperto && (
        <div className="flex flex-col overflow-hidden rounded-xl border border-border">
          {trovati.map((e) => (
            <button
              key={e.id}
              type="button"
              disabled={pending}
              onClick={() => void scegli({ esercizio: e })}
              className="flex min-h-11 items-center gap-2 border-b border-border px-3 text-left text-sm last:border-b-0 hover:bg-surface-hover"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
              <span className="w-11 shrink-0"><Figura nome={e.nome} /></span>
              <span className="min-w-0 flex-1 truncate">{e.nome}</span>
              <span className="text-[12px] text-muted">{METRICHE.find((m) => m.value === e.tipo_metrica)?.label}</span>
            </button>
          ))}
          {nome && !esiste && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="text-muted">Crea &ldquo;{nome}&rdquo;:</span>
              {METRICHE.map((m) => (
                <button key={m.value} type="button" disabled={pending} onClick={() => void scegli({ nuovo: nome, metrica: m.value })} className="btn-secondary max-md:min-h-11">
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {!nome && trovati.length === 0 && <p className="px-3 py-2 text-sm text-muted">Scrivi il nome del primo esercizio.</p>}
        </div>
      )}
    </div>
  );
}
