"use client";

import { useState } from "react";

// Giri e pausa di un blocco a circuito: valgono per tutti i suoi esercizi.
export function GiriBlocco({
  nome,
  giri,
  pausa,
  onSalva,
}: {
  nome: string;
  giri: number;
  pausa: number;
  onSalva: (giri: number, pausa: number) => Promise<void>;
}) {
  const [bozza, setBozza] = useState({ giri: String(giri), pausa: String(pausa) });
  const [errato, setErrato] = useState(false);

  async function salva() {
    const g = Number(bozza.giri);
    const p = Number(bozza.pausa || "0");
    if (!Number.isInteger(g) || g < 1 || g > 30 || !Number.isInteger(p) || p < 0 || p > 600) return setErrato(true);
    setErrato(false);
    if (g === giri && p === pausa) return;
    try {
      await onSalva(g, p);
    } catch {
      setErrato(true);
    }
  }
  const campo = (chiave: "giri" | "pausa", etichetta: string, unita?: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] text-muted">{etichetta}</span>
      <span className="flex items-center gap-1">
        <input
          value={bozza[chiave]}
          inputMode="numeric"
          aria-label={`${etichetta} di ${nome}`}
          aria-invalid={errato}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setBozza((b) => ({ ...b, [chiave]: e.target.value }))}
          onBlur={() => void salva()}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className={`field-input font-figures !w-[62px] !px-1 text-center ${errato ? "!border-spesa" : ""}`}
        />
        {unita && <span className="text-[13px] text-muted">{unita}</span>}
      </span>
    </label>
  );
  return (
    <div className="flex items-end gap-3">
      {campo("giri", "Giri")}
      {campo("pausa", "Pausa a fine giro", "s")}
    </div>
  );
}
