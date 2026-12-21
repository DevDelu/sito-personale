"use client";

import { useState } from "react";
import { contestoAggiuntivo, dividiMigliorato, type Persona, type Target } from "@/lib/prompt-builder/modello";
import type { ProgettoConConteggi } from "@/lib/prompt-builder/queries";
import { rifinisciInStreaming } from "./flusso";
import { BadgeRiservato, Copia, Output, ScegliTarget } from "./pezzi";

export function Migliora({ progetti, persone }: { progetti: ProgettoConConteggi[]; persone: Persona[] }) {
  const [originale, setOriginale] = useState("");
  const [motivo, setMotivo] = useState("");
  const [target, setTarget] = useState<Target>("gemini");
  const [progettoId, setProgettoId] = useState("");
  const [output, setOutput] = useState("");
  const [nota, setNota] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const progetto = progetti.find((p) => p.id === progettoId) ?? null;

  async function migliora() {
    if (!originale.trim()) {
      setNota("Incolla prima il prompt da migliorare.");
      return;
    }
    if (progetto?.riservato) {
      const extra = contestoAggiuntivo(target, progetto, persone.filter((a) => a.progetto_id === progetto.id));
      setOutput([originale.trim(), extra].filter(Boolean).join("\n\n"));
      setNota("Progetto riservato: ho aggiunto il contesto al tuo prompt senza inviarlo a un'AI.");
      return;
    }
    setInCorso(true);
    setNota("Groq sta migliorando il prompt…");
    try {
      const testo = await rifinisciInStreaming(
        { modo: "migliora", target, progettoId: progetto?.id ?? null, originale, motivo },
        (t) => setOutput(dividiMigliorato(t).prompt),
        new AbortController().signal,
      );
      const { prompt, note } = dividiMigliorato(testo);
      setOutput(prompt);
      setNota(note || "Migliorato con Groq.");
    } catch (e) {
      setNota(e instanceof Error ? e.message : "Groq non ha risposto. Riprova.");
    } finally {
      setInCorso(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div data-fb-area="prompt.migliora.modulo" className="contents">
        <form
          className="card flex flex-col gap-4 p-4"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void migliora();
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Il tuo prompt</span>
            <textarea className="field-input min-h-[200px]" value={originale} onChange={(e) => setOriginale(e.target.value)} placeholder="Incolla il prompt da migliorare." />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Cosa non ti convince del risultato <span className="font-normal text-muted">(facoltativo)</span>
            </span>
            <textarea className="field-input min-h-[80px]" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Es. l'output è troppo generico, ignora i nomi degli stakeholder." />
          </label>
          <ScegliTarget value={target} onChange={setTarget} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Contesto da aggiungere</span>
            <select className="field-input" value={progettoId} onChange={(e) => setProgettoId(e.target.value)}>
              <option value="">Nessun progetto</option>
              {progetti.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {p.cliente ? ` · ${p.cliente}` : ""}
                </option>
              ))}
            </select>
            {progetto?.riservato && <BadgeRiservato />}
          </label>
          <div>
            <button type="submit" className="btn-primary min-h-[44px]" disabled={inCorso}>
              {progetto?.riservato ? "Aggiungi il contesto" : "Migliora"}
            </button>
          </div>
        </form>
      </div>
      <Output titolo="Versione migliorata" valore={output} onChange={setOutput} nota={nota} azioni={<Copia testo={output} />} />
    </div>
  );
}
