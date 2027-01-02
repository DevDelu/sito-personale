"use client";

import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, Copy, GripVertical, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useSchedaMutations } from "@/hooks/useSchedaMutations";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { CampiEsercizio } from "./CampiEsercizio";
import { Figura } from "./Figura";
import { GiriBlocco } from "./GiriBlocco";
import { CercaEsercizio, type SceltaEsercizio } from "./CercaEsercizio";
import { SchedaEsercizioModal } from "./SchedaEsercizioModal";
import { mostraToast } from "@/lib/toast/bus";
import { valoriIniziali } from "@/lib/allenamento/campi-scheda";
import { giriDi, pausaGiroDi } from "@/lib/allenamento/passi";
import type { SchedaEsercizioFields, NuovoSchedaEsercizioInput } from "@/app/(private)/allenamenti/actions";
import type { Esercizio, Scheda, SchedaEsercizioConNome } from "@/lib/allenamento/types";
import { ModalDialog } from "@/components/ui/ModalDialog";

type CampiModale = SchedaEsercizioFields &
  Pick<NuovoSchedaEsercizioInput, "esercizio_id" | "nuovo_esercizio_nome" | "nuovo_esercizio_tipo_metrica">;

type Blocco = { nome: string; esercizi: SchedaEsercizioConNome[] };

function raggruppaPerBlocco(righe: SchedaEsercizioConNome[]): Blocco[] {
  const mappa = new Map<string, SchedaEsercizioConNome[]>();
  const ordine: string[] = [];
  for (const r of righe) {
    if (!mappa.has(r.blocco)) {
      mappa.set(r.blocco, []);
      ordine.push(r.blocco);
    }
    mappa.get(r.blocco)!.push(r);
  }
  return ordine.map((nome) => ({ nome, esercizi: mappa.get(nome)! }));
}

function campiDi(r: SchedaEsercizioConNome): SchedaEsercizioFields {
  return {
    blocco: r.blocco,
    tipo_riga: r.tipo_riga,
    target_serie: r.target_serie,
    target_rip_min: r.target_rip_min,
    target_rip_max: r.target_rip_max,
    target_peso: r.target_peso,
    target_tempo_sec: r.target_tempo_sec,
    riposo_sec: r.riposo_sec,
    rounds: r.rounds,
    lavoro_sec: r.lavoro_sec,
    pausa_sec: r.pausa_sec,
    zona_corporea: r.zona_corporea,
    note: r.note,
    giri: r.giri ?? null,
    pausa_giro_sec: r.pausa_giro_sec ?? null,
    per_lato: r.per_lato ?? false,
  };
}

export function SchedaEditor({
  scheda,
  righe,
  catalogo,
}: {
  scheda: Scheda;
  righe: SchedaEsercizioConNome[];
  catalogo: Esercizio[];
}) {
  const router = useRouter();
  const { aggiornaEsercizio, eliminaEsercizio, verificaEliminabile, aggiungiEsercizio, aggiornaGiri, riordina, rinominaBlocco, eliminaBlocco, pending, error, azzeraErrore } =
    useSchedaMutations();

  const blocchi = useMemo(() => raggruppaPerBlocco(righe), [righe]);
  const nomiBlocchi = useMemo(() => blocchi.map((b) => b.nome), [blocchi]);

  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [inModifica, setInModifica] = useState<SchedaEsercizioConNome | null>(null);
  // Un blocco esiste solo con dentro un esercizio: quello nuovo resta qui finché
  // non si aggiunge il primo.
  const [bloccoNuovo, setBloccoNuovo] = useState<string | null>(null);
  const [chiedeNome, setChiedeNome] = useState(false);
  const [nomeBozza, setNomeBozza] = useState("");
  const [eliminandoRiga, setEliminandoRiga] = useState<SchedaEsercizioConNome | null>(null);
  const [eliminandoBlocco, setEliminandoBlocco] = useState<string | null>(null);
  const [rinominandoBlocco, setRinominandoBlocco] = useState<string | null>(null);
  const [nuovoNomeBlocco, setNuovoNomeBlocco] = useState("");

  function flattenIds(nuoviBlocchi: Blocco[]): string[] {
    return nuoviBlocchi.flatMap((b) => b.esercizi.map((e) => e.id));
  }

  async function applicaRiordino(nuoviBlocchi: Blocco[]) {
    await riordina(flattenIds(nuoviBlocchi));
    router.refresh();
  }

  async function spostaBlocco(index: number, direzione: -1 | 1) {
    const target = index + direzione;
    if (target < 0 || target >= blocchi.length) return;
    const copia = blocchi.slice();
    [copia[index], copia[target]] = [copia[target], copia[index]];
    await applicaRiordino(copia);
  }

  async function spostaEsercizio(bloccoIndex: number, esIndex: number, direzione: -1 | 1) {
    const target = esIndex + direzione;
    const blocco = blocchi[bloccoIndex];
    if (target < 0 || target >= blocco.esercizi.length) return;
    const esercizi = blocco.esercizi.slice();
    [esercizi[esIndex], esercizi[target]] = [esercizi[target], esercizi[esIndex]];
    const copia = blocchi.slice();
    copia[bloccoIndex] = { ...blocco, esercizi };
    await applicaRiordino(copia);
  }

  function handleBloccoDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = blocchi.findIndex((b) => b.nome === active.id);
    const newIndex = blocchi.findIndex((b) => b.nome === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    applicaRiordino(arrayMove(blocchi, oldIndex, newIndex));
  }

  function handleEsercizioDragEnd(bloccoIndex: number, event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const blocco = blocchi[bloccoIndex];
    const oldIndex = blocco.esercizi.findIndex((e) => e.id === active.id);
    const newIndex = blocco.esercizi.findIndex((e) => e.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const copia = blocchi.slice();
    copia[bloccoIndex] = { ...blocco, esercizi: arrayMove(blocco.esercizi, oldIndex, newIndex) };
    applicaRiordino(copia);
  }

  async function aggiungi(blocco: string, scelta: SceltaEsercizio) {
    azzeraErrore();
    const metrica = "esercizio" in scelta ? scelta.esercizio.tipo_metrica : scelta.metrica;
    // In un circuito il nuovo esercizio prende giri e pausa del blocco.
    const delBlocco = blocchi.find((b) => b.nome === blocco)?.esercizi ?? [];
    const giri = giriDi(delBlocco);
    await aggiungiEsercizio({
      ...valoriIniziali(metrica, righe),
      ...(giri ? { giri, pausa_giro_sec: pausaGiroDi(delBlocco), target_serie: null, riposo_sec: null } : {}),
      blocco,
      scheda_id: scheda.id,
      ...("esercizio" in scelta
        ? { esercizio_id: scelta.esercizio.id }
        : { nuovo_esercizio_nome: scelta.nuovo, nuovo_esercizio_tipo_metrica: scelta.metrica }),
    });
    if (blocco === bloccoNuovo) setBloccoNuovo(null);
    router.refresh();
  }

  async function duplica(r: SchedaEsercizioConNome) {
    azzeraErrore();
    try {
      await aggiungiEsercizio({ ...campiDi(r), scheda_id: scheda.id, esercizio_id: r.esercizio_id });
    } catch {
      return; // il messaggio è già in pagina
    }
    mostraToast({ testo: `${r.esercizio_nome} duplicato in fondo al blocco` });
    router.refresh();
  }

  async function salvaValori(r: SchedaEsercizioConNome, modifica: Partial<SchedaEsercizioFields>) {
    azzeraErrore();
    await aggiornaEsercizio(r.id, { ...campiDi(r), ...modifica, esercizio_id: r.esercizio_id });
    router.refresh();
  }

  function apriNuovoBlocco() {
    azzeraErrore();
    setNomeBozza("");
    setChiedeNome(true);
  }

  function confermaNuovoBlocco(e: React.FormEvent) {
    e.preventDefault();
    const nome = nomeBozza.trim();
    if (!nome) return;
    // Nome già usato: si aggiunge in quel blocco, non se ne crea un doppione.
    if (!nomiBlocchi.includes(nome)) setBloccoNuovo(nome);
    setChiedeNome(false);
  }

  async function handleSalvaModale(fields: CampiModale) {
    if (!inModifica) return;
    try {
      if (!fields.esercizio_id) {
        // Il modale offre anche "nuovo esercizio": va creato prima di togliere
        // la riga vecchia.
        await verificaEliminabile(inModifica.id);
        await aggiungiEsercizio({ ...fields, scheda_id: scheda.id });
        await eliminaEsercizio(inModifica.id);
      } else {
        await aggiornaEsercizio(inModifica.id, { ...fields, esercizio_id: fields.esercizio_id });
      }
    } catch {
      return; // il modale resta aperto con il motivo
    }
    setInModifica(null);
    router.refresh();
  }

  async function handleEliminaRiga() {
    if (!eliminandoRiga) return;
    try {
      await eliminaEsercizio(eliminandoRiga.id);
    } catch {
      return; // il dialogo resta aperto con il messaggio
    }
    setEliminandoRiga(null);
    router.refresh();
  }

  async function handleEliminaBlocco() {
    if (!eliminandoBlocco) return;
    try {
      await eliminaBlocco(scheda.id, eliminandoBlocco);
    } catch {
      return; // il dialogo resta aperto con il messaggio
    }
    setEliminandoBlocco(null);
    router.refresh();
  }

  // L'errore del dialogo non deve restare in pagina dopo la chiusura.
  function chiudiRinomina() {
    azzeraErrore();
    setRinominandoBlocco(null);
  }

  async function handleRinominaBlocco() {
    if (!rinominandoBlocco || !nuovoNomeBlocco.trim()) return;
    try {
      await rinominaBlocco(scheda.id, rinominandoBlocco, nuovoNomeBlocco.trim());
    } catch {
      return; // il dialogo resta aperto con il motivo
    }
    setRinominandoBlocco(null);
    setNuovoNomeBlocco("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={scheda.nome}
        parent={{ href: "/allenamenti/schede", label: "Le mie schede" }}
        action={
          <button
            type="button"
            onClick={apriNuovoBlocco}
            className="flex h-11 w-11 items-center justify-center text-accent active:opacity-60"
            aria-label="Nuovo blocco"
          >
            <Plus className="h-5 w-5" strokeWidth={2.25} />
          </button>
        }
      />

      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate font-display text-2xl font-semibold tracking-tight">{scheda.nome}</h1>
          <p className="text-sm text-muted">Scrivi nei campi per cambiare serie, ripetizioni e riposo: si salva da solo.</p>
        </div>
        <button
          type="button"
          onClick={apriNuovoBlocco}
          className="btn-secondary flex shrink-0 items-center gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuovo blocco
        </button>
      </div>

      {error && !eliminandoRiga && !eliminandoBlocco && !rinominandoBlocco && (
        <p className="text-sm text-spesa" role="alert">
          {error}
        </p>
      )}

      <DndContext id={`${dndId}-blocchi`} sensors={sensors} onDragEnd={handleBloccoDragEnd}>
        <SortableContext items={nomiBlocchi} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-4">
            {blocchi.map((blocco, bloccoIndex) => (
              <SortableBlocco key={blocco.nome} id={blocco.nome}>
                <div className="flex min-w-0 items-center gap-1 max-md:flex-wrap">
                  <div className="flex shrink-0 flex-col max-md:flex-row">
                    <button
                      type="button"
                      onClick={() => spostaBlocco(bloccoIndex, -1)}
                      disabled={bloccoIndex === 0}
                      aria-label={`Sposta in su il blocco ${blocco.nome}`}
                      className="btn-icon !h-7 !w-7 disabled:opacity-30"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => spostaBlocco(bloccoIndex, 1)}
                      disabled={bloccoIndex === blocchi.length - 1}
                      aria-label={`Sposta in giù il blocco ${blocco.nome}`}
                      className="btn-icon !h-7 !w-7 disabled:opacity-30"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                  {/* Su telefono il nome ha una riga tutta sua: tra frecce e pulsanti ne restavano pochi pixel. */}
                  <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold max-md:order-first max-md:line-clamp-2 max-md:basis-full max-md:whitespace-normal max-md:break-words">
                    {blocco.nome}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      azzeraErrore();
                      setRinominandoBlocco(blocco.nome);
                      setNuovoNomeBlocco(blocco.nome);
                    }}
                    aria-label="Rinomina blocco"
                    className="btn-icon !h-7 !w-7 shrink-0"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      azzeraErrore();
                      setEliminandoBlocco(blocco.nome);
                    }}
                    aria-label="Elimina blocco"
                    className="btn-icon !h-7 !w-7 shrink-0 hover:!text-spesa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {giriDi(blocco.esercizi) !== null && (
                  <GiriBlocco
                    key={`${giriDi(blocco.esercizi)}-${pausaGiroDi(blocco.esercizi)}`}
                    nome={blocco.nome}
                    giri={giriDi(blocco.esercizi)!}
                    pausa={pausaGiroDi(blocco.esercizi)}
                    onSalva={async (giri, pausa) => {
                      azzeraErrore();
                      await aggiornaGiri(scheda.id, blocco.nome, { giri, pausa_giro_sec: pausa });
                      router.refresh();
                    }}
                  />
                )}

                <DndContext id={`${dndId}-esercizi-${bloccoIndex}`} sensors={sensors} onDragEnd={(e) => handleEsercizioDragEnd(bloccoIndex, e)}>
                  <SortableContext
                    items={blocco.esercizi.map((e) => e.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ul className="flex flex-col gap-2">
                      {blocco.esercizi.map((r, esIndex) => (
                        <SortableEsercizioRow key={r.id} id={r.id}>
                          <div className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end lg:gap-x-6">
                            <div className="flex min-w-0 items-start gap-1 lg:w-56 lg:self-center">
                              <span className="w-12 shrink-0"><Figura nome={r.esercizio_nome} /></span>
                              <span className="min-w-0 flex-1 pt-1.5 text-[15px] font-medium break-words">{r.esercizio_nome}</span>
                              <button type="button" onClick={() => spostaEsercizio(bloccoIndex, esIndex, -1)} disabled={esIndex === 0} aria-label={`Sposta in su ${r.esercizio_nome}`} className="btn-icon disabled:opacity-30">
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => spostaEsercizio(bloccoIndex, esIndex, 1)} disabled={esIndex === blocco.esercizi.length - 1} aria-label={`Sposta in giù ${r.esercizio_nome}`} className="btn-icon disabled:opacity-30">
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <CampiEsercizio riga={r} onSalva={(m) => salvaValori(r, m)} />
                            {(r.note || r.zona_corporea) && <p className="text-[13px] text-muted lg:order-last lg:w-full">{[r.zona_corporea, r.note].filter(Boolean).join(" · ")}</p>}
                            <div className="flex flex-wrap gap-1.5 lg:ml-auto lg:pb-1">
                              <button type="button" onClick={() => duplica(r)} disabled={pending} className="btn-secondary flex items-center gap-1.5 !px-3 !py-1 text-xs">
                                <Copy className="h-3 w-3 max-md:h-4 max-md:w-4" /> <span className="max-md:sr-only">Duplica</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  azzeraErrore();
                                  setInModifica(r);
                                }}
                                className="btn-secondary flex items-center gap-1.5 !px-3 !py-1 text-xs"
                              >
                                <SlidersHorizontal className="h-3 w-3 max-md:h-4 max-md:w-4" /> <span className="max-md:sr-only">Altre opzioni</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  azzeraErrore();
                                  setEliminandoRiga(r);
                                }}
                                className="btn-secondary flex items-center gap-1.5 !px-3 !py-1 text-xs hover:!text-spesa"
                              >
                                <Trash2 className="h-3 w-3 max-md:h-4 max-md:w-4" /> <span className="max-md:sr-only">Togli</span>
                              </button>
                            </div>
                          </div>
                        </SortableEsercizioRow>
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>

                <CercaEsercizio catalogo={catalogo} blocco={blocco.nome} pending={pending} onScegli={(s) => aggiungi(blocco.nome, s)} />
              </SortableBlocco>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {bloccoNuovo && (
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold">{bloccoNuovo}</span>
            <button type="button" onClick={() => setBloccoNuovo(null)} className="btn-secondary !px-3 !py-1 text-xs">
              Annulla
            </button>
          </div>
          <CercaEsercizio autoFocus catalogo={catalogo} blocco={bloccoNuovo} pending={pending} onScegli={(s) => aggiungi(bloccoNuovo, s)} />
        </div>
      )}

      {blocchi.length === 0 && !bloccoNuovo && (
        <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-muted">
          La scheda è vuota. Crea il primo blocco, per esempio &ldquo;Riscaldamento&rdquo;, e aggiungi gli esercizi.
          <button type="button" onClick={apriNuovoBlocco} className="btn-primary">
            Nuovo blocco
          </button>
        </div>
      )}

      {chiedeNome && (
        <ModalDialog onClose={() => setChiedeNome(false)}>
          <form data-fb-area="allenamenti.nuovo-blocco" onSubmit={confermaNuovoBlocco} className="modal-panel flex w-full max-w-sm flex-col gap-4 p-5">
            <TestataFoglio titolo="Nuovo blocco" onIndietro={() => setChiedeNome(false)} />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-muted">Nome</span>
              <input autoFocus value={nomeBozza} onChange={(e) => setNomeBozza(e.target.value)} placeholder="es. Trazioni e dip" className="field-input" />
            </label>
            <PiedeFoglio>
              <button type="submit" disabled={!nomeBozza.trim()} className="btn-primary">
                Continua
              </button>
            </PiedeFoglio>
          </form>
        </ModalDialog>
      )}

      {inModifica && (
        <SchedaEsercizioModal
          riga={inModifica}
          blocchiEsistenti={nomiBlocchi}
          catalogo={catalogo}
          pending={pending}
          error={error}
          onSave={handleSalvaModale}
          onCancel={() => {
            azzeraErrore();
            setInModifica(null);
          }}
        />
      )}

      {eliminandoRiga && (
        <DeleteConfirmDialog
          titolo={eliminandoRiga.esercizio_nome}
          title="Eliminare questo esercizio dalla scheda?"
          description={
            <>
              &ldquo;{eliminandoRiga.esercizio_nome}&rdquo; verrà rimosso dal blocco &ldquo;{eliminandoRiga.blocco}&rdquo;.
              L&apos;esercizio resta nel catalogo, ma questa riga della scheda verrà eliminata definitivamente.
            </>
          }
          pending={pending}
          error={error}
          onConfirm={handleEliminaRiga}
          onCancel={() => {
            azzeraErrore();
            setEliminandoRiga(null);
          }}
        />
      )}

      {eliminandoBlocco && (
        <DeleteConfirmDialog
          titolo={eliminandoBlocco}
          title="Eliminare l'intero blocco?"
          description={
            <>
              Il blocco &ldquo;{eliminandoBlocco}&rdquo; e tutti i suoi{" "}
              {blocchi.find((b) => b.nome === eliminandoBlocco)?.esercizi.length ?? 0} esercizi verranno rimossi dalla
              scheda. L&apos;operazione non è reversibile.
            </>
          }
          pending={pending}
          error={error}
          onConfirm={handleEliminaBlocco}
          onCancel={() => {
            azzeraErrore();
            setEliminandoBlocco(null);
          }}
        />
      )}

      {rinominandoBlocco && (
        <ModalDialog onClose={chiudiRinomina}>
          <div data-fb-area="allenamenti.rinomina-blocco" className="modal-panel flex w-full max-w-sm flex-col gap-4 p-5">
            <TestataFoglio titolo="Rinomina blocco" onIndietro={chiudiRinomina} />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-muted">Nome blocco</span>
              <input
                autoFocus
                value={nuovoNomeBlocco}
                onChange={(e) => setNuovoNomeBlocco(e.target.value)}
                className="field-input"
              />
            </label>
            {error && (
              <p className="text-sm text-spesa" role="alert">
                {error}
              </p>
            )}
            <PiedeFoglio>
              <button type="button" onClick={handleRinominaBlocco} disabled={pending} className="btn-primary">
                {pending ? "Salvataggio..." : "Salva"}
              </button>
            </PiedeFoglio>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}

// Wrapper drag&drop per un blocco intero (header + lista esercizi): il
// bottone su/giù resta come alternativa accessibile (tastiera/screen
// reader), il grip è solo un secondo modo di fare la stessa azione.
function SortableBlocco({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="card flex flex-col gap-3 p-4"
    >
      <div className="flex min-w-0 items-start gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Trascina per riordinare il blocco"
          className="btn-icon !h-6 !w-6 shrink-0 cursor-grab touch-none max-md:!hidden active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}

function SortableEsercizioRow({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm"
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Trascina per riordinare l'esercizio"
          className="btn-icon !h-5 !w-5 shrink-0 cursor-grab touch-none max-md:!hidden active:cursor-grabbing"
        >
          <GripVertical className="h-3 w-3" />
        </button>
      </div>
      {children}
    </li>
  );
}
