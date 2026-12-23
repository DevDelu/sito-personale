"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { DateSelectArg, DatesSetArg, EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { DateClickArg, EventResizeDoneArg } from "@fullcalendar/interaction";
import { Undo2 } from "lucide-react";
import { useAgendaMutations } from "@/hooks/useAgendaMutations";
import { coloreEvento } from "@/lib/agenda/colori";
import { eCompleanno } from "@/lib/agenda/compleanni-calendario";
import { dateDaCalendario, giorno, giornoDopoLaFine, spostaGiorno } from "@/lib/agenda/giorni-interi";
import type { Evento } from "@/lib/agenda/types";
import type { BozzaEvento, Punto } from "./NuovoEventoRapido";
import type { Periodo } from "./AgendaBoard";

// Stesso formato di FullCalendar per dateStr/dateClick (data locale, non
// UTC): usato per confrontare la cella del giorno col giorno selezionato.
function dataLocale(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const oraLocale = (d: Date) => `${dataLocale(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const punto = (e: { clientX: number; clientY: number } | null): Punto | null => (e ? { x: e.clientX, y: e.clientY } : null);

// Sotto 768px la vista Mese ha celle da ~50px: tetto di 3 eventi per cella (il
// resto in "+N"); l'aspetto è in app/globals.css (.agenda-calendar).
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
  onRiquadro,
  onEvento,
  onPeriodo,
  onCambiato,
}: {
  eventi: Evento[];
  selezionata: string | null;
  // Clic (o trascinamento) su giorni od orari vuoti.
  onRiquadro: (bozza: BozzaEvento) => void;
  onEvento: (evento: Evento, punto: Punto | null) => void;
  onPeriodo: (periodo: Periodo) => void;
  onCambiato: () => void;
}) {
  const { aggiorna } = useAgendaMutations();
  const [undo, setUndo] = useState<SpostamentoUndo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [aOre, setAOre] = useState(false);
  const calendario = useRef<FullCalendar>(null);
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
    // I compleanni si gestiscono dalla loro pagina: qui non si spostano.
    editable: !eCompleanno(e.id),
    classNames: ["agenda-evento"],
  }));

  // Appena salvato o chiuso il riquadro la selezione trascinata sparisce.
  useEffect(() => {
    calendario.current?.getApi().unselect();
  }, [eventi]);

  // Un riquadro cliccato vale il giorno intero in vista Mese, un'ora nelle viste
  // a ore; trascinando si sceglie la durata, come in Google Calendar.
  function handleClick(info: DateClickArg) {
    const p = punto(info.jsEvent);
    if (info.allDay) onRiquadro({ inizio: `${info.dateStr}T09:00`, fine: `${info.dateStr}T10:00`, tuttoIlGiorno: true, punto: p });
    else {
      const fine = new Date(info.date.getTime() + 60 * 60 * 1000);
      onRiquadro({ inizio: oraLocale(info.date), fine: oraLocale(fine), tuttoIlGiorno: false, punto: p });
    }
  }
  function handleSelezione(info: DateSelectArg) {
    const p = punto(info.jsEvent);
    if (!info.allDay) {
      // Mezz'ora sola è un clic: lo gestisce handleClick.
      if (info.end.getTime() - info.start.getTime() <= 30 * 60 * 1000) return;
      return onRiquadro({ inizio: oraLocale(info.start), fine: oraLocale(info.end), tuttoIlGiorno: false, punto: p });
    }
    const ultimo = spostaGiorno(giorno(info.endStr), -1);
    if (ultimo <= giorno(info.startStr)) return;
    onRiquadro({ inizio: `${giorno(info.startStr)}T09:00`, fine: `${ultimo}T10:00`, tuttoIlGiorno: true, punto: p });
  }
  function handlePeriodo(info: DatesSetArg) {
    setAOre(info.view.type.startsWith("timeGrid"));
    onPeriodo({ da: dataLocale(info.start), a: dataLocale(info.end) });
  }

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
      onCambiato();
    } catch {
      arg.revert();
    }
  }

  async function handleUndo() {
    if (!undo) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    const daRipristinare = undo;
    setUndo(null);
    try {
      await aggiorna(daRipristinare.id, daRipristinare.precedente);
    } finally {
      onCambiato();
    }
  }

  return (
    <div className="relative">
      <div className="agenda-calendar card p-3">
        <FullCalendar
          ref={calendario}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: "prev,next today", center: "title", right: stretto ? "dayGridMonth,timeGridWeek,listWeek" : "timeGridDay,timeGridWeek,dayGridMonth,listWeek" }}
          datesSet={handlePeriodo}
          selectable
          selectMirror
          unselectCancel='[role="dialog"]'
          selectLongPressDelay={400}
          select={handleSelezione}
          nowIndicator
          scrollTime="07:00:00"
          slotLabelFormat={{ hour: "2-digit", minute: "2-digit" }}
          allDayText="giorno"
          moreLinkText={(n) => (stretto ? `+${n}` : `altri ${n}`)}
          events={fcEvents}
          editable
          eventStartEditable
          eventDurationEditable
          dayMaxEvents={stretto ? 3 : true}
          eventDisplay="block"
          height={aOre ? 720 : "auto"}
          locale="it"
          // Le frecce della toolbar hanno già il nome dal pulsante (buttonHints): l'icona
          // role="img" senza testo alternativo è decorativa.
          viewDidMount={(arg) => {
            arg.el.closest(".fc")?.querySelectorAll(".fc-icon[role='img']").forEach((el) => el.setAttribute("aria-hidden", "true"));
          }}
          firstDay={1}
          buttonText={{ today: "Oggi", day: "Giorno", month: "Mese", week: "Settimana", list: "Lista" }}
          dayCellClassNames={(arg) => (dataLocale(arg.date) === selezionata ? ["agenda-day-selezionato"] : [])}
          dateClick={handleClick}
          eventClick={(info: EventClickArg) => {
            const evento = eventi.find((e) => e.id === info.event.id);
            info.jsEvent.preventDefault();
            if (evento) onEvento(evento, punto(info.jsEvent));
          }}
          // Il colore dell'evento come variabile: il fondo tenue lo fa il CSS.
          eventDidMount={(info) => info.el.style.setProperty("--ev", info.event.backgroundColor)}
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
