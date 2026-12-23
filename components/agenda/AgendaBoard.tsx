"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { useAgendaMutations } from "@/hooks/useAgendaMutations";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { DayPanel } from "./DayPanel";
import { DettaglioEvento } from "./DettaglioEvento";
import { EventoFormModal } from "./EventoFormModal";
import { NuovoEventoRapido, type BozzaEvento, type Punto } from "./NuovoEventoRapido";
import { QuickAddBar } from "./QuickAddBar";
import { eventoNelGiorno, giornoInizio } from "@/lib/agenda/prossimi";
import type { EventoPatch } from "@/app/(private)/agenda/actions";
import type { Evento } from "@/lib/agenda/types";

// FullCalendar (core + plugin daygrid/timegrid/list/interaction) è una
// libreria pesante: import dinamico con ssr:false per tenerla fuori dal
// bundle iniziale della route /agenda, stesso principio di ChartsSection in
// spese/investimenti (vedi commento lì).
const CalendarView = dynamic(() => import("./CalendarView").then((m) => m.CalendarView), { ssr: false });
// Solo client: "oggi", "domani" e gli orari dipendono dal fuso del
// dispositivo, lato server (UTC) darebbero un mismatch di idratazione.
const ProssimiImpegni = dynamic(() => import("./ProssimiImpegni").then((m) => m.ProssimiImpegni), { ssr: false });

// Data locale del dispositivo (non UTC). Sul server non si conosce il fuso:
// lo snapshot è null e il giorno di default compare dopo l'idratazione.
function nessunaSottoscrizione() {
  return () => {};
}
function oggiLocale(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type Periodo = { da: string; a: string };

// Orchestratore client, sul modello di Google Calendar: clic su un riquadro =
// nuovo evento lì (anche su telefono, al primo tocco), clic su un evento =
// dettaglio con modifica ed eliminazione.
export function AgendaBoard({ eventi, periodo }: { eventi: Evento[]; periodo: Periodo }) {
  const router = useRouter();
  const { crea, aggiorna, elimina, pending, error } = useAgendaMutations();

  // undefined = nessuna scelta ancora: vale "oggi", così il pannello non è
  // mai vuoto all'apertura. null = chiuso esplicitamente dall'utente.
  const [scelta, setScelta] = useState<string | null | undefined>(undefined);
  const oggi = useSyncExternalStore(nessunaSottoscrizione, oggiLocale, () => null);
  const giornoSelezionato = scelta === undefined ? oggi : scelta;

  // Mesi fuori da quelli arrivati con la pagina: si chiede solo quello a schermo.
  const [altri, setAltri] = useState<Evento[]>([]);
  const [erroreMese, setErroreMese] = useState(false);
  const visibile = useRef<Periodo | null>(null);
  const caricaPeriodo = useCallback(
    async (p: Periodo) => {
      visibile.current = p;
      setErroreMese(false);
      if (p.da >= periodo.da && p.a <= periodo.a) return;
      try {
        const res = await fetch(`/api/agenda/eventi?da=${p.da}&a=${p.a}`);
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { eventi: Evento[] };
        // Se nel frattempo si è cambiato mese, questa risposta è vecchia.
        if (visibile.current === p) setAltri(json.eventi);
      } catch {
        if (visibile.current === p) setErroreMese(true);
      }
    },
    [periodo.da, periodo.a]
  );

  const tutti = useMemo(() => {
    const mappa = new Map(altri.map((e) => [e.id, e]));
    for (const e of eventi) mappa.set(e.id, e);
    return [...mappa.values()];
  }, [eventi, altri]);

  // Dopo una modifica: i dati della pagina più il mese a schermo, se è un altro.
  const ricarica = useCallback(() => {
    router.refresh();
    if (visibile.current) void caricaPeriodo({ ...visibile.current });
  }, [router, caricaPeriodo]);

  const [bozza, setBozza] = useState<BozzaEvento | null>(null);
  const [dettaglio, setDettaglio] = useState<{ evento: Evento; punto: Punto | null } | null>(null);
  const [form, setForm] = useState<{ evento: Evento | null; bozza?: BozzaEvento } | null>(null);
  const [daEliminare, setDaEliminare] = useState<Evento | null>(null);
  const [eliminazioneFallita, setEliminazioneFallita] = useState(false);

  function cliccaRiquadro(nuova: BozzaEvento) {
    setScelta(nuova.inizio.slice(0, 10));
    setBozza(nuova);
  }

  async function salvaNuovo(patch: EventoPatch) {
    await crea(patch);
    setBozza(null);
    ricarica();
  }

  async function salvaForm(patch: EventoPatch) {
    if (form?.evento) await aggiorna(form.evento.id, patch);
    else await crea(patch);
    setForm(null);
    ricarica();
  }

  async function confermaElimina() {
    if (!daEliminare) return;
    setEliminazioneFallita(false);
    try {
      await elimina(daEliminare.id);
    } catch {
      setEliminazioneFallita(true);
      return;
    }
    setAltri((lista) => lista.filter((e) => e.id !== daEliminare.id));
    setDaEliminare(null);
    ricarica();
  }

  return (
    // Su schermi larghi il calendario è al centro e "Da fare" gli sta a fianco.
    <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
      <QuickAddBar onCreato={ricarica} />

      <CalendarView
        eventi={tutti}
        selezionata={giornoSelezionato}
        onRiquadro={cliccaRiquadro}
        onEvento={(evento, punto) => {
          setScelta(giornoInizio(evento));
          setDettaglio({ evento, punto });
        }}
        onPeriodo={caricaPeriodo}
        onCambiato={ricarica}
      />
      {erroreMese && (
        <p className="text-sm text-spesa" role="alert">
          Non riesco a caricare gli eventi di questo mese.{" "}
          <button type="button" className="font-semibold underline" onClick={() => visibile.current && caricaPeriodo({ ...visibile.current })}>
            Riprova
          </button>
        </p>
      )}

      {giornoSelezionato ? (
        <div className="xl:col-start-1">
          <DayPanel
            data={giornoSelezionato}
            eventi={tutti.filter((e) => eventoNelGiorno(e, giornoSelezionato))}
            onNuovo={() => setBozza({ inizio: `${giornoSelezionato}T09:00`, fine: `${giornoSelezionato}T10:00`, tuttoIlGiorno: false, punto: null })}
            onEvento={(evento) => setDettaglio({ evento, punto: null })}
            onClose={() => setScelta(null)}
          />
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-2 p-8 text-center text-sm text-muted">
          <CalendarDays className="h-5 w-5" />
          Seleziona un giorno nel calendario per vedere eventi e posta.
        </div>
      )}

      {/* Dopo il calendario (23/12/2026); su schermi larghi gli sta a fianco. */}
      <div className="xl:col-start-2 xl:row-span-4 xl:row-start-1">
        <ProssimiImpegni eventi={eventi} onSelectEvent={(evento) => setDettaglio({ evento, punto: null })} />
      </div>

      {bozza && (
        <NuovoEventoRapido
          key={`${bozza.inizio}-${bozza.fine}`}
          bozza={bozza}
          pending={pending}
          error={error}
          onSalva={salvaNuovo}
          onAltreOpzioni={(b) => {
            setBozza(null);
            setForm({ evento: null, bozza: b });
          }}
          onChiudi={() => setBozza(null)}
        />
      )}
      {dettaglio && (
        <DettaglioEvento
          evento={dettaglio.evento}
          punto={dettaglio.punto}
          onModifica={() => {
            setForm({ evento: dettaglio.evento });
            setDettaglio(null);
          }}
          onElimina={() => {
            setDaEliminare(dettaglio.evento);
            setDettaglio(null);
          }}
          onChiudi={() => setDettaglio(null)}
        />
      )}
      {form && (
        <EventoFormModal
          evento={form.evento}
          dataIniziale={
            form.bozza && {
              data: form.bozza.inizio.slice(0, 10),
              titoloIniziale: form.bozza.titolo,
              inizio: form.bozza.inizio,
              fine: form.bozza.fine,
              tuttoIlGiorno: form.bozza.tuttoIlGiorno,
            }
          }
          pending={pending}
          error={error}
          onSave={(patch) => void salvaForm(patch).catch(() => {})}
          onCancel={() => setForm(null)}
        />
      )}
      {daEliminare && (
        <DeleteConfirmDialog
          titolo={daEliminare.titolo}
          title="Eliminare questo evento?"
          description={
            <>
              &ldquo;{daEliminare.titolo}&rdquo; verrà rimosso definitivamente
              {daEliminare.google_event_id ? " (anche da Google Calendar, se raggiungibile)" : ""}.
            </>
          }
          pending={pending}
          error={eliminazioneFallita ? error : null}
          onConfirm={confermaElimina}
          onCancel={() => {
            setDaEliminare(null);
            setEliminazioneFallita(false);
          }}
        />
      )}
    </div>
  );
}
