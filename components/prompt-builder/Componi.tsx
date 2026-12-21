"use client";

import { useMemo, useRef, useState } from "react";
import {
  DELIVERABLE,
  FORMATI,
  LINGUE,
  LUNGHEZZE,
  TONI,
  componi,
  deliverableDa,
  riempi,
  type Brief,
  type Documento,
  type Persona,
  type Target,
} from "@/lib/prompt-builder/modello";
import type { DocumentoBreve, ProgettoConConteggi } from "@/lib/prompt-builder/queries";
import { aggiungiCronologia, testiDocumenti } from "@/app/(private)/prompt/actions";
import { rifinisciInStreaming } from "./flusso";
import { BadgeRiservato, Chips, Copia, Output, ScegliTarget } from "./pezzi";

export function Componi({
  progetti,
  persone,
  documenti,
  profilo,
  promptIniziale,
}: {
  progetti: ProgettoConConteggi[];
  persone: Persona[];
  documenti: DocumentoBreve[];
  profilo: string;
  promptIniziale: { testo: string; nonce: number } | null;
}) {
  const [progettoId, setProgettoId] = useState("");
  const [target, setTarget] = useState<Target>("gemini");
  const [deliverable, setDeliverable] = useState(DELIVERABLE[0].k);
  const [richiesta, setRichiesta] = useState("");
  const [materiale, setMateriale] = useState("");
  const [personeScelte, setPersoneScelte] = useState<string[]>([]);
  const [docScelti, setDocScelti] = useState<string[]>([]);
  const [lingua, setLingua] = useState(LINGUE[0]);
  const [tono, setTono] = useState(TONI[0]);
  const [lunghezza, setLunghezza] = useState("Media");
  const [formato, setFormato] = useState(FORMATI.gemini[0]);
  const [domandePrima, setDomandePrima] = useState(false);
  const [controlloQualita, setControlloQualita] = useState(true);
  const [nienteInventato, setNienteInventato] = useState(true);
  const [output, setOutput] = useState("");
  const [nota, setNota] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const controllo = useRef<AbortController | null>(null);
  const campoRichiesta = useRef<HTMLTextAreaElement>(null);

  const progetto = progetti.find((p) => p.id === progettoId) ?? null;
  const personeProgetto = useMemo(() => persone.filter((a) => a.progetto_id === progettoId), [persone, progettoId]);
  const docProgetto = useMemo(() => documenti.filter((d) => d.progetto_id === progettoId), [documenti, progettoId]);

  // Prompt riaperto dalla cronologia: si applica una volta per ogni "Apri in Componi".
  const [ultimoRiaperto, setUltimoRiaperto] = useState<number | null>(null);
  if (promptIniziale && promptIniziale.nonce !== ultimoRiaperto) {
    setUltimoRiaperto(promptIniziale.nonce);
    setOutput(promptIniziale.testo);
    setNota("Riaperto dalla cronologia.");
  }

  function cambiaTarget(t: Target) {
    setTarget(t);
    if (!FORMATI[t].includes(formato)) setFormato(FORMATI[t][0]);
  }

  function cambiaProgetto(id: string) {
    setProgettoId(id);
    setPersoneScelte([]);
    setDocScelti([]);
  }

  async function genera(conAi: boolean) {
    if (!richiesta.trim()) {
      setNota("Scrivi prima cosa ti serve.");
      campoRichiesta.current?.focus();
      return;
    }
    let docs: Documento[] = [];
    if (docScelti.length) {
      const r = await testiDocumenti(docScelti);
      if (r.error) {
        setNota("Non riesco a leggere i documenti: " + r.error);
        return;
      }
      docs = r.dati ?? [];
    }
    const brief: Brief = {
      target,
      deliverable,
      progetto,
      persone: personeProgetto.filter((a) => personeScelte.includes(a.id)),
      documenti: docs,
      richiesta,
      materiale: materiale.trim(),
      lingua,
      tono,
      lunghezza,
      formato,
      domandePrima,
      controlloQualita,
      nienteInventato,
    };
    const modello = componi(brief, profilo);
    const salva = (prompt: string) =>
      void aggiungiCronologia({
        progettoId: progetto?.id ?? null,
        deliverable: deliverableDa(deliverable).l,
        target,
        richiesta: richiesta.slice(0, 300),
        prompt,
      });

    if (!conAi || progetto?.riservato) {
      setOutput(modello);
      setNota(progetto?.riservato ? "Progetto riservato: prompt composto qui, nulla è stato inviato a un'AI." : "Prompt composto dal modello.");
      salva(modello);
      return;
    }

    const ctrl = new AbortController();
    controllo.current = ctrl;
    setInCorso(true);
    setNota("Groq sta rifinendo il prompt…");
    try {
      const testo = await rifinisciInStreaming(
        { modo: "rifinisci", target, progettoId: progetto?.id ?? null, bozza: componi(brief, profilo, true) },
        setOutput,
        ctrl.signal,
      );
      const finale = riempi(testo, brief);
      setOutput(finale);
      setNota("Rifinito con Groq. Rileggilo e completa le parti tra parentesi quadre.");
      salva(finale);
    } catch (e) {
      setOutput(modello);
      salva(modello);
      setNota(
        ctrl.signal.aborted
          ? "Interrotto: ecco il prompt composto dal modello."
          : `${e instanceof Error ? e.message : "Groq non ha risposto."} Ecco il prompt composto dal modello.`,
      );
    } finally {
      setInCorso(false);
      controllo.current = null;
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div data-fb-area="prompt.componi.modulo" className="contents">
        <form
          className="card flex flex-col gap-4 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void genera(true);
          }}
          autoComplete="off"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Progetto</span>
            <select className="field-input" value={progettoId} onChange={(e) => cambiaProgetto(e.target.value)}>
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

          <ScegliTarget value={target} onChange={cambiaTarget} />

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Deliverable</span>
            <Chips
              label="Deliverable"
              items={DELIVERABLE.map((d) => ({ value: d.k, label: d.l }))}
              value={deliverable}
              onChange={setDeliverable}
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Cosa ti serve</span>
            <textarea
              ref={campoRichiesta}
              className="field-input min-h-[110px]"
              value={richiesta}
              onChange={(e) => setRichiesta(e.target.value)}
              placeholder="Es. SAL settimanale per lo sponsor: siamo in ritardo di una settimana sul collaudo, serve una decisione sul rinvio del go-live."
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Materiale grezzo <span className="font-normal text-muted">(appunti, trascrizioni, dati, mail)</span>
            </span>
            <textarea
              className="field-input min-h-[110px]"
              value={materiale}
              onChange={(e) => setMateriale(e.target.value)}
              placeholder="Finisce nel prompt così com'è. Non viene inviato a Groq: lo rimetto io dopo la rifinitura."
            />
          </label>

          <Spunte
            titolo="Persone coinvolte o destinatari"
            vuoto={progettoId ? "Nessuna persona salvata per questo progetto." : "Scegli un progetto per vedere le persone."}
            voci={personeProgetto.map((a) => ({ id: a.id, etichetta: a.nome + (a.ruolo ? ` — ${a.ruolo}` : "") }))}
            scelte={personeScelte}
            onChange={setPersoneScelte}
          />
          <Spunte
            titolo="Documenti da includere"
            vuoto={progettoId ? "Nessun documento per questo progetto." : "Scegli un progetto per vedere i documenti."}
            voci={docProgetto.map((d) => ({ id: d.id, etichetta: `${d.nome} · ${Math.round(d.caratteri / 1000)}k caratteri` }))}
            scelte={docScelti}
            onChange={setDocScelti}
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Scelta label="Lingua dell'output" value={lingua} options={LINGUE} onChange={setLingua} />
            <Scelta label="Tono" value={tono} options={TONI} onChange={setTono} />
            <Scelta label="Lunghezza" value={lunghezza} options={LUNGHEZZE} onChange={setLunghezza} />
          </div>
          <Scelta label="Dove userai l'output" value={formato} options={FORMATI[target]} onChange={setFormato} />

          <div className="flex flex-col">
            <Spunta label="Fammi domande prima di iniziare" checked={domandePrima} onChange={setDomandePrima} />
            <Spunta label="Aggiungi il controllo qualità finale" checked={controlloQualita} onChange={setControlloQualita} />
            <Spunta label="Segna i dati mancanti invece di inventarli" checked={nienteInventato} onChange={setNienteInventato} />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary min-h-[44px]" disabled={inCorso || !!progetto?.riservato}>
              Genera prompt
            </button>
            <button type="button" className="btn-secondary min-h-[44px]" disabled={inCorso} onClick={() => void genera(false)}>
              Solo modello
            </button>
          </div>
        </form>
      </div>

      <div data-fb-area="prompt.componi.risultato" className="contents">
        <Output
          titolo="Il tuo prompt"
          valore={output}
          onChange={setOutput}
          nota={nota}
          azioni={
            <>
              <Copia testo={output} />
              {inCorso && (
                <button type="button" className="btn-secondary min-h-[44px]" onClick={() => controllo.current?.abort()}>
                  Interrompi
                </button>
              )}
            </>
          }
        />
      </div>
    </div>
  );
}

function Scelta({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select className="field-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

function Spunta({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
      <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Spunte({
  titolo,
  vuoto,
  voci,
  scelte,
  onChange,
}: {
  titolo: string;
  vuoto: string;
  voci: { id: string; etichetta: string }[];
  scelte: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{titolo}</legend>
      <div className="max-h-56 overflow-auto rounded-lg border border-border bg-surface px-3 py-1">
        {voci.length === 0 ? (
          <p className="py-2 text-sm text-muted">{vuoto}</p>
        ) : (
          voci.map((v) => (
            <Spunta
              key={v.id}
              label={v.etichetta}
              checked={scelte.includes(v.id)}
              onChange={(on) => onChange(on ? [...scelte, v.id] : scelte.filter((x) => x !== v.id))}
            />
          ))
        )}
      </div>
    </fieldset>
  );
}
