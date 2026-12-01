"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { DateClickArg, EventResizeDoneArg } from "@fullcalendar/interaction";
import { Undo2 } from "lucide-react";
import { useAgendaMutations } from "@/hooks/useAgendaMutations";
import { coloreEvento } from "@/lib/agenda/colori";
import { dateDaCalendario, giorno, giornoDopoLaFine } from "@/lib/agenda/giorni-interi";
import type { Evento } from "@/lib/agenda/types";

// Stesso formato di FullCalendar per dateStr/dateClick (data locale, non
// UTC): usato per confrontare la cella del giorno col giorno selezionato.
function dataLocale(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Sotto 768px la vista Mese ha celle da ~50px: tetto di 3 eventi per cella (il
// resto in "+N"); l'aspetto a pallini è in app/globals.css (.agenda-calendar).
function iscrivitiSchermoStretto(notifica: () => void) {
  const mq = window.matchMedia("(max-width: 767px)");
  mq.addEventListener("change", notifica);
  return () => mq.removeEventListener("change", notifica);
}
function schermoStretto(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}

type SpostamentoUndo = {
  id: string;
  titolo: string;
  precedente: { data_inizio: string; data_fine: string; tutto_il_giorno: boolean };
};

// Trascinando tra la riga "tutto il giorno" e le fasce orarie cambia anche il
// tipo di evento, quindi va salvato insieme alle date.
function dateEvento(e: EventDropArg["event"]) {
  if (e.allDay) return { ...dateDaCalendario(e.startStr, e.endStr), tutto_il_giorno: true };
  if (!e.start) return null;
  return {
    data_inizio: e.start.toISOString(),
    // Appena tolto da "tutto il giorno" FullCalendar non ha una fine: un'ora.
    data_fine: (e.end ?? new Date(e.start.getTime() + 60 * 60 * 1000)).toISOString(),
    tutto_il_giorno: false,
  };
}

export function CalendarView({
  eventi,
  selezionata,
  onSelectDate,
  onSelectEvent,
}: {
  eventi: Evento[];
  selezionata: string | null;
  onSelectDate: (data: string) => void;
  onSelectEvent: (evento: Evento) => void;
}) {
  const router = useRouter();
  const { aggiorna } = useAgendaMutations();
  const [undo, setUndo] = useState<SpostamentoUndo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stretto = useSyncExternalStore(iscrivitiSchermoStretto, schermoStretto, () => false);

  const fcEvents = eventi.map((e) => ({
    id: e.id,
    title: e.titolo,
    // Giorni interi come date semplici (fine esclusa): niente fusi di mezzo.
    start: e.tutto_il_giorno ? giorno(e.data_inizio) : e.data_inizio,
    end: e.tutto_il_giorno ? giornoDopoLaFine(e.data_inizio, e.data_fine) : e.data_fine,
    allDay: e.tutto_il_giorno,
    backgroundColor: coloreEvento(e),
    borderColor: coloreEvento(e),
    // Su più giorni: in vista Mese su telefono resta una barretta, non un pallino.
    classNames: e.data_inizio.slice(0, 10) !== e.data_fine.slice(0, 10) ? ["agenda-evento-lungo"] : [],
  }));

  function mostraUndo(id: string, titolo: string, precedente: { data_inizio: string; data_fine: string; tutto_il_giorno: boolean }) {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ id, titolo, precedente });
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  }

  // Stessa gestione per drag&drop e resize: entrambi cambiano
  // data_inizio/data_fine e riportano l'evento a pending_push (lato server,
  // in aggiornaEvento). `oldEvent` espone gli orari precedenti al gesto,
  // usati per l'undo senza dover tenere uno stato separato lato client.
  async function handleSposta(arg: EventDropArg | EventResizeDoneArg) {
    const evento = arg.event;
    const nuove = dateEvento(evento);
    if (!nuove) return;
    const precedente = dateEvento(arg.oldEvent) ?? nuove;

    try {
      await aggiorna(evento.id, nuove);
      mostraUndo(evento.id, evento.title, precedente);
      router.refresh();
    } catch {
      arg.revert();
    }
  }

  async function handleUndo() {
    if (!undo) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    const daRipristinare = undo;
    setUndo(null);
    await aggiorna(daRipristinare.id, daRipristinare.precedente);
    router.refresh();
  }

  return (
    <div className="relative">
      <div className="agenda-calendar card p-3">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,listWeek" }}
          events={fcEvents}
          editable
          eventStartEditable
          eventDurationEditable
          dayMaxEvents={stretto ? 3 : true}
          eventDisplay="block"
          height="auto"
          locale="it"
          // Le frecce della toolbar hanno già il nome dal pulsante (buttonHints): l'icona
          // role="img" senza testo alternativo è decorativa.
          viewDidMount={(arg) => {
            arg.el.closest(".fc")?.querySelectorAll(".fc-icon[role='img']").forEach((el) => el.setAttribute("aria-hidden", "true"));
          }}
          firstDay={1}
          buttonText={{ today: "Oggi", month: "Mese", week: "Settimana", list: "Lista" }}
          dayCellClassNames={(arg) => (dataLocale(arg.date) === selezionata ? ["agenda-day-selezionato"] : [])}
          dateClick={(info: DateClickArg) => onSelectDate(info.dateStr)}
          eventClick={(info: EventClickArg) => {
            const evento = eventi.find((e) => e.id === info.event.id);
            if (evento) onSelectEvent(evento);
          }}
          eventDrop={handleSposta}
          eventResize={handleSposta}
        />
      </div>

      {undo && (
        <div className="fixed inset-x-0 top-[calc(1rem+env(safe-area-inset-top))] z-50 flex justify-center px-4">
          <div className="animate-slide-up flex items-center gap-3 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg">
            <span>&ldquo;{undo.titolo}&rdquo; spostato</span>
            <button
              type="button"
              onClick={handleUndo}
              className="flex items-center gap-1 rounded-full bg-background/15 px-2.5 py-1 text-xs font-semibold max-md:min-h-11 max-md:px-4 max-md:text-[13px] transition-colors hover:bg-background/25"
            >
              <Undo2 className="h-3 w-3" />
              Annulla
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
