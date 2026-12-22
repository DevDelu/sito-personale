"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ExternalLink, Mail, Plus, X } from "lucide-react";
import { coloreEvento } from "@/lib/agenda/colori";
import type { Evento } from "@/lib/agenda/types";

type Tab = "eventi" | "posta";
type MailMessage = { id: string; da: string; a: string; oggetto: string; snippet: string; data: string };
type MailRisposta = { ricevute: MailMessage[]; inviate: MailMessage[] };

const ICONA_TAB = { eventi: CalendarDays, posta: Mail } as const;

function formatDataLunga(data: string): string {
  return new Date(`${data}T00:00:00Z`).toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

function formatOra(iso: string, tuttoIlGiorno: boolean): string {
  if (tuttoIlGiorno) return "Tutto il giorno";
  return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

// Un header "Da"/"A" di Gmail è tipicamente `Nome Cognome <email@dominio.it>`
// (a volte solo l'email nuda): separare nome ed email fa capire subito da
// quale indirizzo/dominio arriva un messaggio, invece di dover leggere una
// stringa unica potenzialmente lunga.
function parseIndirizzo(header: string): { nome: string | null; email: string } {
  const match = header.match(/^"?([^"<]*)"?\s*<([^>]+)>$/);
  if (match) {
    const nome = match[1].trim();
    return { nome: nome || null, email: match[2].trim() };
  }
  return { nome: null, email: header.trim() };
}

export function DayPanel({
  data,
  eventi,
  onNuovo,
  onEvento,
  onClose,
}: {
  data: string;
  eventi: Evento[];
  onNuovo: () => void;
  onEvento: (evento: Evento) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("eventi");

  const [mail, setMail] = useState<MailRisposta | null>(null);
  const [mailCaricamento, setMailCaricamento] = useState(false);
  const [mailErrore, setMailErrore] = useState<string | null>(null);
  const [mailCaricata, setMailCaricata] = useState(false);

  // Cambio giorno selezionato (nuove props dal calendario): riallinea lo
  // stato locale invece di lasciare la posta del giorno precedente.
  const [dataCorrente, setDataCorrente] = useState(data);
  if (data !== dataCorrente) {
    setDataCorrente(data);
    setMail(null);
    setMailCaricata(false);
    setMailCaricamento(false);
    setMailErrore(null);
    setTab("eventi");
  }

  // La posta è asincrona: se nel frattempo si cambia giorno, la sua risposta
  // non deve finire nel pannello del giorno nuovo.
  const giornoMostrato = useRef(dataCorrente);
  useEffect(() => {
    giornoMostrato.current = dataCorrente;
  }, [dataCorrente]);

  async function caricaMail() {
    if (mailCaricata || mailCaricamento) return;
    const giorno = dataCorrente;
    const superata = () => giornoMostrato.current !== giorno;
    setMailCaricamento(true);
    setMailErrore(null);
    try {
      const res = await fetch(`/api/agenda/mail?data=${giorno}`);
      const json = await res.json();
      if (superata()) return;
      if (!res.ok) {
        setMailErrore(json.error ?? "Impossibile caricare la posta.");
        return;
      }
      setMail(json);
      setMailCaricata(true);
    } catch {
      if (!superata()) setMailErrore("Impossibile caricare la posta.");
    } finally {
      if (!superata()) setMailCaricamento(false);
    }
  }

  function handleTabClick(t: Tab) {
    setTab(t);
    if (t === "posta") caricaMail();
  }

  return (
    <div className="card flex h-full flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold capitalize">{formatDataLunga(dataCorrente)}</h2>
        <button type="button" onClick={onClose} aria-label="Chiudi pannello" className="btn-icon">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex w-fit items-center gap-0.5 rounded-full border border-border p-0.5">
        {(
          [
            { value: "eventi", label: "Eventi", conteggio: eventi.length },
            { value: "posta", label: "Posta", conteggio: mail ? mail.ricevute.length + mail.inviate.length : null },
          ] as const
        ).map((t) => {
          const Icona = ICONA_TAB[t.value];
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => handleTabClick(t.value)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 max-md:min-h-11 max-md:px-4 text-xs font-medium transition-all duration-150 ease-out ${
                tab === t.value ? "bg-accent text-accent-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              <Icona className="h-3.5 w-3.5" />
              {t.label}
              {t.conteggio !== null && t.conteggio > 0 && (
                <span
                  className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[12px] font-semibold ${
                    tab === t.value ? "bg-accent-foreground/20" : "bg-accent/15 text-accent"
                  }`}
                >
                  {t.conteggio}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "eventi" && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onNuovo}
            className="btn-secondary flex w-fit items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuovo evento
          </button>

          {eventi.length === 0 ? (
            <p className="text-sm text-muted">Nessun evento in questo giorno.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {eventi.map((e) => (
                <li key={e.id} data-fb-entita={`evento:${e.id}`}>
                  <button
                    type="button"
                    onClick={() => onEvento(e)}
                    className="flex min-h-11 w-full min-w-0 items-start gap-2 rounded-xl border border-border p-3 text-left transition-colors hover:bg-surface-hover"
                  >
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: coloreEvento(e) }} />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium">{e.titolo}</span>
                      <span className="font-figures text-xs text-muted">{formatOra(e.data_inizio, e.tutto_il_giorno)}</span>
                      {e.luogo && <span className="text-xs text-muted">{e.luogo}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "posta" && (
        <div className="flex flex-col gap-3">
          {mailCaricamento && <p className="text-sm text-muted">Caricamento posta...</p>}
          {mailErrore && <p className="text-sm text-spesa">{mailErrore}</p>}
          {mail && (
            <>
              <MailSection titolo="Ricevute" messaggi={mail.ricevute} ruolo="da" />
              <MailSection titolo="Inviate" messaggi={mail.inviate} ruolo="a" />
              {mail.ricevute.length === 0 && mail.inviate.length === 0 && (
                <p className="text-sm text-muted">Nessuna mail in questo giorno.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MailSection({
  titolo,
  messaggi,
  ruolo,
}: {
  titolo: string;
  messaggi: MailMessage[];
  // "da" (Ricevute): il mittente è il punto di interesse — da dove arriva.
  // "a" (Inviate): il destinatario è il punto di interesse — a chi è andata.
  ruolo: "da" | "a";
}) {
  if (messaggi.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{titolo}</span>
      <ul className="flex flex-col gap-2">
        {messaggi.map((m) => {
          const { nome, email } = parseIndirizzo(ruolo === "da" ? m.da : m.a);
          return (
            <li key={m.id} className="flex flex-col gap-1.5 rounded-xl border border-border p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block truncate font-semibold">{nome ?? email}</span>
                  {nome && <span className="block truncate font-figures text-xs text-muted">{email}</span>}
                </div>
                <a
                  href={`https://mail.google.com/mail/u/0/#inbox/${m.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-icon shrink-0"
                  aria-label="Apri in Gmail"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <span className="truncate text-foreground/90">{m.oggetto}</span>
              <span className="truncate text-xs text-muted">{m.snippet}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
