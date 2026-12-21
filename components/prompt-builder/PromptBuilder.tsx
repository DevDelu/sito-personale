"use client";

import { useState } from "react";
import { SegmentedPicker } from "@/components/ui/SegmentedControl";
import type { Persona } from "@/lib/prompt-builder/modello";
import type { DocumentoBreve, ProgettoConConteggi, VoceCronologia } from "@/lib/prompt-builder/queries";
import { Componi } from "./Componi";
import { Contesti } from "./Contesti";
import { Cronologia } from "./Cronologia";
import { Migliora } from "./Migliora";

type Sezione = "componi" | "migliora" | "contesti" | "cronologia";

const SEZIONI: { value: Sezione; label: string }[] = [
  { value: "componi", label: "Componi" },
  { value: "migliora", label: "Migliora" },
  { value: "contesti", label: "Progetti" },
  { value: "cronologia", label: "Cronologia" },
];

export function PromptBuilder(props: {
  progetti: ProgettoConConteggi[];
  persone: Persona[];
  documenti: DocumentoBreve[];
  cronologia: VoceCronologia[];
  profilo: string;
}) {
  const [sezione, setSezione] = useState<Sezione>(props.progetti.length ? "componi" : "contesti");
  const [riaperto, setRiaperto] = useState<{ testo: string; nonce: number } | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="max-w-xl">
        <SegmentedPicker label="Sezione del Prompt Builder" items={SEZIONI} value={sezione} onChange={setSezione} />
      </div>
      {/* Componi resta montato: cambiando scheda non si perde quello che hai scritto. */}
      <div hidden={sezione !== "componi"}>
        <Componi {...props} promptIniziale={riaperto} />
      </div>
      {sezione === "migliora" && <Migliora progetti={props.progetti} persone={props.persone} />}
      {sezione === "contesti" && <Contesti {...props} />}
      {sezione === "cronologia" && (
        <Cronologia
          voci={props.cronologia}
          onApri={(testo) => {
            setRiaperto({ testo, nonce: Date.now() });
            setSezione("componi");
          }}
        />
      )}
    </div>
  );
}
