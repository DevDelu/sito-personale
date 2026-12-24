"use client";

import Link from "next/link";
import { AlignLeft, MapPin, Pencil, Trash2, ChevronLeft } from "lucide-react";
import { coloreEvento } from "@/lib/agenda/colori";
import { eCompleanno } from "@/lib/agenda/compleanni-calendario";
import { ultimoGiorno } from "@/lib/agenda/giorni-interi";
import type { Evento } from "@/lib/agenda/types";
import type { Punto } from "./NuovoEventoRapido";
import { Riquadro } from "./Riquadro";

function quando(e: Evento): string {
  const giorno = (iso: string, utc: boolean) =>
    new Date(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", ...(utc ? { timeZone: "UTC" } : {}) });
  if (e.tutto_il_giorno) {
    const primo = e.data_inizio.slice(0, 10);
    const ultimo = ultimoGiorno(e.data_inizio, e.data_fine);
    const da = giorno(`${primo}T12:00:00Z`, true);
    return ultimo > primo ? `Da ${da} a ${giorno(`${ultimo}T12:00:00Z`, true)}` : `${da}, tutto il giorno`;
  }
  const ora = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const [da, a] = [giorno(e.data_inizio, false), giorno(e.data_fine, false)];
  return da === a ? `${da}, ${ora(e.data_inizio)} – ${ora(e.data_fine)}` : `${da} ${ora(e.data_inizio)} – ${a} ${ora(e.data_fine)}`;
}

// Le descrizioni che arrivano da Google possono contenere HTML: qui solo testo.
const soloTesto = (html: string) => html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").trim();

export function DettaglioEvento({
  evento,
  punto,
  onModifica,
  onElimina,
  onChiudi,
}: {
  evento: Evento;
  punto: Punto | null;
  onModifica: () => void;
  onElimina: () => void;
  onChiudi: () => void;
}) {
  const compleanno = eCompleanno(evento.id);
  const descrizione = evento.descrizione ? soloTesto(evento.descrizione) : "";
  return (
    <Riquadro punto={punto} area="agenda.dettaglio" etichetta={evento.titolo} onChiudi={onChiudi}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={onChiudi} aria-label="Indietro" className="foglio-indietro -mt-1.5">
          <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <span className="mt-2 h-3.5 w-3.5 shrink-0 rounded" style={{ backgroundColor: coloreEvento(evento) }} />
        <div className="min-w-0 flex-1">
          <p className="text-[19px] leading-snug break-words">{evento.titolo}</p>
          <p className="text-sm text-muted first-letter:uppercase">{quando(evento)}</p>
        </div>
      </div>
      {evento.luogo && (
        <p className="flex gap-3 text-sm">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden /> <span className="min-w-0 break-words">{evento.luogo}</span>
        </p>
      )}
      {descrizione && (
        <p className="flex gap-3 text-sm">
          <AlignLeft className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="max-h-40 min-w-0 overflow-y-auto break-words whitespace-pre-line">{descrizione}</span>
        </p>
      )}
      <div className="flex justify-end gap-2">
        {compleanno ? (
          <Link prefetch={false} href="/agenda/compleanni" className="btn-secondary">
            Apri i compleanni
          </Link>
        ) : (
          <>
            <button type="button" onClick={onElimina} className="btn-secondary mr-auto flex items-center gap-1.5 hover:!text-spesa">
              <Trash2 className="h-3.5 w-3.5" /> Elimina
            </button>
            <button type="button" onClick={onModifica} className="btn-primary flex items-center gap-1.5">
              <Pencil className="h-3.5 w-3.5" /> Modifica
            </button>
          </>
        )}
      </div>
    </Riquadro>
  );
}
