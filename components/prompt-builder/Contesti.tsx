"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Persona } from "@/lib/prompt-builder/modello";
import type { DocumentoBreve, ProgettoConConteggi } from "@/lib/prompt-builder/queries";
import { estraiTesto } from "@/lib/prompt-builder/estrai-testo";
import {
  aggiungiDocumento,
  eliminaDocumento,
  eliminaPersona,
  eliminaProgetto,
  importaBackup,
  salvaPersona,
  salvaProfilo,
  salvaProgetto,
  type DatiPersona,
  type DatiProgetto,
} from "@/app/(private)/prompt/actions";

const PROGETTO_VUOTO: DatiProgetto = {
  nome: "",
  cliente: "",
  riservato: false,
  obiettivo_perimetro: "",
  fase_stato: "",
  vincoli: "",
  glossario: "",
  stile_cliente: "",
  note: "",
};
const PERSONA_VUOTA: DatiPersona = { nome: "", ruolo: "", organizzazione: "", rapporto: "", note: "" };

export function Contesti({
  progetti,
  persone,
  documenti,
  profilo,
}: {
  progetti: ProgettoConConteggi[];
  persone: Persona[];
  documenti: DocumentoBreve[];
  profilo: string;
}) {
  const router = useRouter();
  const [aperto, setAperto] = useState<string | null | "nuovo">(null);
  const [stato, setStato] = useState("");

  const progetto = aperto && aperto !== "nuovo" ? progetti.find((p) => p.id === aperto) ?? null : null;

  async function importa(file: File) {
    setStato("Importo il backup…");
    const r = await importaBackup(await file.text());
    if (r.error) setStato(r.error);
    else {
      setStato(`Backup importato: ${r.dati?.progetti} progetti, ${r.dati?.persone} persone, ${r.dati?.documenti} documenti.`);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div data-fb-area="prompt.contesti.progetti" className="contents">
        <aside className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-[44px]" onClick={() => setAperto("nuovo")}>
              Nuovo progetto
            </button>
            <label className="btn-secondary inline-flex min-h-[44px] cursor-pointer items-center">
              Importa backup dall&apos;artefatto
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importa(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {stato && <p className="text-sm text-muted" role="status">{stato}</p>}
          <ul className="flex flex-col gap-2">
            {progetti.length === 0 && <li className="text-sm text-muted">Nessun progetto ancora.</li>}
            {progetti.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={p.id === aperto}
                  onClick={() => setAperto(p.id)}
                  className={`card block w-full p-3 text-left ${p.id === aperto ? "shadow-[inset_4px_0_0_var(--accent)]" : ""}`}
                >
                  <b className="block">{p.nome}</b>
                  <small className="text-muted">
                    {p.cliente || "Cliente non indicato"} · {p.persone} persone · {p.documenti} documenti
                    {p.riservato ? " · riservato" : ""}
                  </small>
                </button>
              </li>
            ))}
          </ul>
          <Profilo iniziale={profilo} />
        </aside>
      </div>

      <div data-fb-area="prompt.contesti.editor" className="contents">
        <section className="card p-4">
          {aperto === null ? (
            <p className="text-[15px] text-muted">
              Crea un progetto o sceglilo dall&apos;elenco. Più contesto gli dai (obiettivo, fase, vincoli, persone, documenti), più il prompt sarà fedele.
            </p>
          ) : (
            <EditorProgetto
              key={aperto}
              progetto={progetto}
              persone={persone.filter((a) => a.progetto_id === progetto?.id)}
              documenti={documenti.filter((d) => d.progetto_id === progetto?.id)}
              onSalvato={(id) => {
                setAperto(id);
                router.refresh();
              }}
              onEliminato={() => {
                setAperto(null);
                router.refresh();
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function Campo({ label, value, onChange, area = false, placeholder }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {area ? (
        <textarea className="field-input min-h-[80px]" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="field-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function EditorProgetto({
  progetto,
  persone,
  documenti,
  onSalvato,
  onEliminato,
}: {
  progetto: ProgettoConConteggi | null;
  persone: Persona[];
  documenti: DocumentoBreve[];
  onSalvato: (id: string) => void;
  onEliminato: () => void;
}) {
  const router = useRouter();
  const [d, setD] = useState<DatiProgetto>(
    progetto
      ? {
          nome: progetto.nome,
          cliente: progetto.cliente ?? "",
          riservato: progetto.riservato,
          obiettivo_perimetro: progetto.obiettivo_perimetro ?? "",
          fase_stato: progetto.fase_stato ?? "",
          vincoli: progetto.vincoli ?? "",
          glossario: progetto.glossario ?? "",
          stile_cliente: progetto.stile_cliente ?? "",
          note: progetto.note ?? "",
        }
      : PROGETTO_VUOTO,
  );
  const [msg, setMsg] = useState("");
  const [conferma, setConferma] = useState(false);
  const [persona, setPersona] = useState<DatiPersona>(PERSONA_VUOTA);
  const [personaId, setPersonaId] = useState<string | null>(null);
  const [incollaNome, setIncollaNome] = useState("");
  const [incollaTesto, setIncollaTesto] = useState("");
  const imposta = (k: keyof DatiProgetto) => (v: string) => setD((x) => ({ ...x, [k]: v }));

  async function salva() {
    const r = await salvaProgetto(progetto?.id ?? null, d);
    if (r.error) setMsg(r.error);
    else {
      setMsg(d.riservato ? "Progetto salvato. È riservato: nessun suo dato andrà a un'AI." : "Progetto salvato.");
      onSalvato(r.dati!.id);
    }
  }

  async function aggiungiPersona() {
    if (!progetto) return setMsg("Salva prima il progetto.");
    const r = await salvaPersona(progetto.id, personaId, persona);
    if (r.error) return setMsg(r.error);
    setPersona(PERSONA_VUOTA);
    setPersonaId(null);
    router.refresh();
  }

  async function caricaFile(files: FileList) {
    if (!progetto) return setMsg("Salva prima il progetto.");
    let ok = 0;
    for (const f of Array.from(files)) {
      setMsg(`Leggo ${f.name}…`);
      try {
        const r = await aggiungiDocumento(progetto.id, f.name, await estraiTesto(f));
        if (r.error) setMsg(r.error);
        else ok++;
      } catch {
        setMsg(`Non sono riuscito a leggere ${f.name}. Se è una scansione, incolla il testo.`);
      }
    }
    if (ok) setMsg(ok === 1 ? "1 documento aggiunto." : `${ok} documenti aggiunti.`);
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-4"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        void salva();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Nome progetto" value={d.nome} onChange={imposta("nome")} />
        <Campo label="Cliente" value={d.cliente} onChange={imposta("cliente")} />
      </div>
      <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
        <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={d.riservato} onChange={(e) => setD((x) => ({ ...x, riservato: e.target.checked }))} />
        Riservato: cliente che permette solo Gemini
      </label>
      <p className="-mt-3 text-[13px] text-muted">Per i progetti riservati il prompt si compone solo qui: nessun dato va a Groq né ad altre AI.</p>
      <Campo label="Obiettivo e perimetro" value={d.obiettivo_perimetro} onChange={imposta("obiettivo_perimetro")} area />
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Fase e stato attuale" value={d.fase_stato} onChange={imposta("fase_stato")} area />
        <Campo label="Vincoli (tempi, budget, regole)" value={d.vincoli} onChange={imposta("vincoli")} area />
        <Campo label="Glossario e sigle" value={d.glossario} onChange={imposta("glossario")} area />
        <Campo label="Stile del cliente (format, tono, template)" value={d.stile_cliente} onChange={imposta("stile_cliente")} area />
      </div>
      <Campo label="Altre note" value={d.note} onChange={imposta("note")} area />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary min-h-[44px]">Salva progetto</button>
        {progetto && (
          <button
            type="button"
            className="btn-secondary min-h-[44px] text-stamp"
            onClick={async () => {
              if (!conferma) return setConferma(true);
              const r = await eliminaProgetto(progetto.id);
              if (r.error) setMsg(r.error);
              else onEliminato();
            }}
          >
            {conferma ? "Conferma: elimina anche persone, documenti e cronologia" : "Elimina progetto"}
          </button>
        )}
      </div>
      {msg && <p className="text-sm text-muted" role="status">{msg}</p>}

      {progetto && (
        <>
          <div className="border-t border-dashed border-border pt-4">
            <h3 className="text-[19px] font-semibold">Persone</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {persone.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                  <div className="min-w-0">
                    <b className="block truncate">{a.nome}</b>
                    <small className="text-muted">{[a.ruolo, a.organizzazione, a.rapporto].filter(Boolean).join(" · ")}</small>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      className="btn-secondary min-h-[44px]"
                      onClick={() => {
                        setPersonaId(a.id);
                        setPersona({ nome: a.nome, ruolo: a.ruolo ?? "", organizzazione: a.organizzazione ?? "", rapporto: a.rapporto ?? "", note: a.note ?? "" });
                      }}
                    >
                      Modifica
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-[44px] text-stamp"
                      onClick={async () => {
                        await eliminaPersona(a.id);
                        router.refresh();
                      }}
                    >
                      Elimina
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Campo label="Nome" value={persona.nome} onChange={(v) => setPersona((p) => ({ ...p, nome: v }))} />
              <Campo label="Ruolo" value={persona.ruolo} placeholder="Es. Sponsor, IT manager" onChange={(v) => setPersona((p) => ({ ...p, ruolo: v }))} />
              <Campo label="Organizzazione" value={persona.organizzazione} onChange={(v) => setPersona((p) => ({ ...p, organizzazione: v }))} />
              <Campo label="Rapporto con te" value={persona.rapporto} placeholder="Es. cliente, team, fornitore" onChange={(v) => setPersona((p) => ({ ...p, rapporto: v }))} />
            </div>
            <div className="mt-3">
              <Campo label="Cosa gli interessa, come comunicare con lui" value={persona.note} area onChange={(v) => setPersona((p) => ({ ...p, note: v }))} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary min-h-[44px]" onClick={() => void aggiungiPersona()}>
                {personaId ? "Salva modifiche" : "Aggiungi persona"}
              </button>
              {personaId && (
                <button type="button" className="btn-secondary min-h-[44px]" onClick={() => { setPersonaId(null); setPersona(PERSONA_VUOTA); }}>
                  Annulla modifica
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-dashed border-border pt-4">
            <h3 className="text-[19px] font-semibold">Documenti</h3>
            <p className="text-[13px] text-muted">PDF, Word, testo, Markdown o CSV: il testo si estrae qui sul tuo dispositivo. Fino a 60.000 caratteri per documento.</p>
            <ul className="mt-2 flex flex-col gap-2">
              {documenti.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                  <div className="min-w-0">
                    <b className="block truncate">{doc.nome}</b>
                    <small className="text-muted">{doc.caratteri.toLocaleString("it-IT")} caratteri</small>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary min-h-[44px] shrink-0 text-stamp"
                    onClick={async () => {
                      await eliminaDocumento(doc.id);
                      router.refresh();
                    }}
                  >
                    Elimina
                  </button>
                </li>
              ))}
            </ul>
            <label className="btn-secondary mt-3 inline-flex min-h-[44px] cursor-pointer items-center">
              Carica file
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.md,.csv"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) void caricaFile(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <div className="mt-3 flex flex-col gap-2">
              <Campo label="Oppure incolla un testo" value={incollaNome} placeholder="Titolo, es. Verbale kick-off" onChange={setIncollaNome} />
              <textarea className="field-input min-h-[80px]" aria-label="Testo da incollare" value={incollaTesto} onChange={(e) => setIncollaTesto(e.target.value)} />
              <div>
                <button
                  type="button"
                  className="btn-secondary min-h-[44px]"
                  onClick={async () => {
                    const r = await aggiungiDocumento(progetto.id, incollaNome || "Testo incollato", incollaTesto);
                    if (r.error) return setMsg(r.error);
                    setIncollaNome("");
                    setIncollaTesto("");
                    router.refresh();
                  }}
                >
                  Aggiungi testo
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </form>
  );
}

function Profilo({ iniziale }: { iniziale: string }) {
  const [testo, setTesto] = useState(iniziale);
  const [salvato, setSalvato] = useState("");
  return (
    <label className="mt-4 flex flex-col gap-1.5">
      <span className="text-sm font-medium">Chi sei, per l&apos;AI</span>
      <textarea
        className="field-input min-h-[90px]"
        value={testo}
        onChange={(e) => setTesto(e.target.value)}
        onBlur={async () => {
          if (testo === iniziale) return;
          const r = await salvaProfilo(testo);
          setSalvato(r.error ?? "Profilo salvato.");
        }}
      />
      <span className="text-[13px] text-muted">{salvato || "Va in ogni prompt come punto di vista. Si salva quando esci dal campo."}</span>
    </label>
  );
}
