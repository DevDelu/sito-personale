"use client";

import { useState, type ReactNode } from "react";
import type { Target } from "@/lib/prompt-builder/modello";

export function BadgeRiservato() {
  return (
    <p className="mt-1 inline-block w-fit rounded-md bg-surface-hover px-2.5 py-1.5 text-[13px] font-semibold text-accent">
      Riservato: solo Gemini, nessun invio ad AI
    </p>
  );
}

export function Chips<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((i) => {
        const attivo = i.value === value;
        return (
          <button
            key={i.value}
            type="button"
            role="radio"
            aria-checked={attivo}
            onClick={() => onChange(i.value)}
            className={`min-h-[44px] rounded-full border px-4 text-[15px] font-medium transition-colors ${
              attivo ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-foreground"
            }`}
          >
            {i.label}
          </button>
        );
      })}
    </div>
  );
}

export function ScegliTarget({ value, onChange }: { value: Target; onChange: (t: Target) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">Il prompt è per</span>
      <Chips
        label="Il prompt è per"
        items={[
          { value: "gemini" as const, label: "Gemini" },
          { value: "claude" as const, label: "Claude" },
        ]}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

export function Copia({ testo, etichetta = "Copia" }: { testo: string; etichetta?: string }) {
  const [stato, setStato] = useState(etichetta);
  return (
    <button
      type="button"
      className="btn-primary min-h-[44px]"
      disabled={!testo}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(testo);
          setStato("Copiato");
        } catch {
          setStato("Seleziona e copia a mano");
        }
        setTimeout(() => setStato(etichetta), 1800);
      }}
    >
      {stato}
    </button>
  );
}

export function Output({
  titolo,
  valore,
  onChange,
  nota,
  azioni,
}: {
  titolo: string;
  valore: string;
  onChange: (v: string) => void;
  nota: string;
  azioni: ReactNode;
}) {
  return (
    <section className="card flex flex-col gap-3 border-t-4 border-t-accent p-4 lg:sticky lg:top-4 lg:self-start" aria-live="polite">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-semibold">{titolo}</h2>
        <span className="text-[13px] text-muted">{valore ? `${valore.length.toLocaleString("it-IT")} caratteri` : ""}</span>
      </div>
      <textarea
        className="field-input min-h-[50vh] font-mono text-[15px]"
        spellCheck={false}
        value={valore}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Qui appare il prompt. Puoi modificarlo prima di copiarlo."
      />
      <div className="flex flex-wrap gap-2">{azioni}</div>
      {nota && <p className="whitespace-pre-line text-sm text-muted">{nota}</p>}
    </section>
  );
}
