"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { useConversazioneVocale, type FaseVoce, type RispostaTurno } from "@/hooks/useConversazioneVocale";
import { MOMENTI, type Momento } from "@/lib/alimentazione/momenti";
import { mostraToast } from "@/lib/toast/bus";
import { useWakeLock } from "@/hooks/useWakeLock";
import { MAX_TURNI, type Turno } from "@/lib/assistente/storia";
import type { AttritoEvento } from "@/lib/feedback/types";
import st from "./assistente.module.css";

type StatoBozza = "in_attesa" | "confermata" | "annullata" | "invio" | "gestita";
type Bozza = { id: string; riepilogo: string; momento?: Momento; stato: StatoBozza; messaggio?: string };
type Messaggio = { id: number; ruolo: "user" | "assistant"; testo: string; bozze?: Bozza[] };

// Voci selezionabili della chat vuota: un tocco manda la frase.
const ESEMPI = [
  { emoji: "💸", etichetta: "Segna una spesa", testo: "Devo segnare una spesa" },
  { emoji: "🍽️", etichetta: "Registra un pasto", testo: "Voglio registrare un pasto" },
  { emoji: "📅", etichetta: "Aggiungi un evento", testo: "Voglio aggiungere un evento in agenda" },
  { emoji: "📊", etichetta: "Quanto ho speso questo mese?", testo: "Quanto ho speso questo mese?" },
  { emoji: "📈", etichetta: "Come va il portafoglio?", testo: "Come va il portafoglio?" },
  { emoji: "💪", etichetta: "Come sto questa settimana?", testo: "Come sto di salute questa settimana?" },
];

const ETICHETTE: Record<FaseVoce, string> = {
  spento: "Tocca per parlare",
  avvio: "Apro il microfono…",
  ascolto: "Ti ascolto · tocca per fermare",
  registro: "Ti ascolto… · tocca per fermare",
  penso: "Ci penso… · tocca per fermare",
  parlo: "Tocca per interrompere",
};

let prossimoId = 1;

type Props = {
  // Pagina da cui è stato aperto l'assistente (pulsante centrale): va con
  // ogni turno, così un feedback detto a voce sa a quale pagina si riferisce.
  pagina?: string;
  // Errore che ha fatto comparire l'invito "Qualcosa non va?": l'assistente
  // apre chiedendo cosa è successo.
  attrito?: AttritoEvento;
  // Dentro lo sheet si mette in ascolto da solo (il tap sul pulsante che
  // l'ha aperto ha già sbloccato l'audio).
  avvioAutomatico?: boolean;
  inSheet?: boolean;
  // Nello sheet: pulsante visibile per chiudere (col contenuto lungo il
  // trascinamento è disattivato).
  onChiudi?: () => void;
};

const DOMANDA_ATTRITO = "Ho visto che qualcosa non è andato. Cosa stavi facendo? Raccontamelo e lo passo al team.";

export function ParlaConRadar({ pagina, attrito, avvioAutomatico = false, inSheet = false, onChiudi }: Props = {}) {
  const router = useRouter();
  const [messaggi, setMessaggi] = useState<Messaggio[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [bozza, setBozza] = useState("");
  // Le parole di Lorenzo mentre parla, e poi mentre l'assistente pensa.
  const [dettato, setDettato] = useState("");
  const giroDettato = useRef(0); // scarta le trascrizioni arrivate a frase già chiusa
  const storiaRef = useRef<Turno[]>([]);
  // Le bozze in attesa sullo schermo: "conferma" a voce vale solo per queste.
  const bozzeVisteRef = useRef<string[]>([]);
  useEffect(() => {
    bozzeVisteRef.current = messaggi.flatMap((m) => m.bozze?.filter((b) => b.stato === "in_attesa").map((b) => b.id) ?? []);
  }, [messaggi]);
  const fondoRef = useRef<HTMLDivElement>(null);

  const aggiungi = useCallback((m: Omit<Messaggio, "id">) => {
    setMessaggi((prev) => [...prev, { ...m, id: prossimoId++ }]);
  }, []);

  const aggiornaBozze = useCallback((ids: Map<string, Partial<Omit<Bozza, "id">>>) => {
    setMessaggi((prev) =>
      prev.map((m) =>
        m.bozze?.some((b) => ids.has(b.id))
          ? { ...m, bozze: m.bozze.map((b) => (ids.has(b.id) ? { ...b, ...ids.get(b.id)! } : b)) }
          : m
      )
    );
  }, []);

  // Audio → parole. null se non riesce: chi chiama decide se dirlo.
  const trascrivi = useCallback(async (audio: Blob, nomeFile: string, parziale = false): Promise<{ testo?: string; error?: string }> => {
    const form = new FormData();
    form.append("audio", audio, nomeFile);
    if (parziale) form.append("parziale", "1");
    // L'ultima risposta aiuta a capire quelle brevi ("sì", "centoventi grammi").
    const ultima = storiaRef.current.at(-1);
    if (ultima?.role === "assistant") form.append("contesto", ultima.content.slice(-300));
    const res = await fetch("/api/assistente/trascrivi", { method: "POST", body: form });
    const json = (await res.json().catch(() => ({}))) as { testo?: string; error?: string };
    return res.ok ? { testo: json.testo ?? "" } : { error: json.error ?? "Non ho capito l'audio, riprova." };
  }, []);

  const mostraParziale = useCallback(
    ({ audio, nomeFile }: { audio: Blob; nomeFile: string }) => {
      const giro = giroDettato.current;
      trascrivi(audio, nomeFile, true)
        .then(({ testo }) => {
          if (testo && giro === giroDettato.current) setDettato(testo);
        })
        .catch(() => {}); // è un di più: il turno vero non dipende da questo
    },
    [trascrivi]
  );
  const scartaDettato = useCallback(() => {
    giroDettato.current++;
    setDettato("");
  }, []);

  const invia = useCallback(
    async (dati: { audio?: Blob; nomeFile?: string; testo?: string }): Promise<RispostaTurno | null> => {
      setErrore(null);
      giroDettato.current++;
      let testo = dati.testo;
      if (dati.audio) {
        // Prima le parole, subito a schermo; poi la risposta.
        const esito = await trascrivi(dati.audio, dati.nomeFile ?? "voce.webm").finally(() => setDettato(""));
        if (esito.error) throw new Error(esito.error);
        testo = esito.testo;
      }
      if (!testo) return null;
      const form = new FormData();
      form.append("testo", testo);
      aggiungi({ ruolo: "user", testo });
      form.append("storia", JSON.stringify(storiaRef.current));
      form.append("bozzeViste", JSON.stringify(bozzeVisteRef.current));
      if (pagina) form.append("pagina", pagina);
      if (attrito) form.append("attrito", JSON.stringify(attrito));

      const res = await fetch("/api/assistente/parla", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as Partial<RispostaTurno> & { error?: string; vuoto?: boolean };
      if (!res.ok) throw new Error(json.error ?? "Qualcosa è andato storto.");
      if (json.vuoto || !json.risposta || !json.richiesta) return null;

      const r = json as RispostaTurno;
      aggiungi({
        ruolo: "assistant",
        testo: r.risposta,
        bozze: r.bozze.map((b) => ({ ...b, stato: "in_attesa" as const })),
      });
      if (r.bozzeChiuse.length) aggiornaBozze(new Map(r.bozzeChiuse.map((b) => [b.id, { stato: b.stato, messaggio: b.messaggio }])));
      storiaRef.current = [
        ...storiaRef.current,
        { role: "user" as const, content: r.richiesta },
        { role: "assistant" as const, content: r.risposta },
      ].slice(-MAX_TURNI);
      return r;
    },
    [aggiungi, aggiornaBozze, trascrivi, pagina, attrito]
  );

  // Si muove una cosa sola: la sfera. Il volume va dritto sull'elemento.
  const sferaRef = useRef<HTMLSpanElement>(null);
  const muoviSfera = useCallback((livello: number) => {
    if (sferaRef.current) sferaRef.current.style.transform = `scale(${1 + livello * 0.35})`;
  }, []);
  const voce = useConversazioneVocale({ invia, onErrore: setErrore, onLivello: muoviSfera, onParziale: mostraParziale, onScarto: scartaDettato });
  const attiva = voce.fase !== "spento";
  useWakeLock(attiva);

  useEffect(() => {
    fondoRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messaggi, voce.fase, dettato]);

  // Avvio automatico (sheet): una volta sola, anche col doppio effetto di
  // React in sviluppo.
  const avviatoRef = useRef(false);
  const { avvia, annuncia } = voce;
  useEffect(() => {
    if (!avvioAutomatico || avviatoRef.current) return;
    avviatoRef.current = true;
    async function parti() {
      const ok = await avvia();
      if (!attrito) return;
      aggiungi({ ruolo: "assistant", testo: DOMANDA_ATTRITO });
      storiaRef.current = [{ role: "assistant", content: DOMANDA_ATTRITO }];
      if (ok) annuncia(DOMANDA_ATTRITO);
    }
    void parti();
  }, [avvioAutomatico, attrito, avvia, annuncia, aggiungi]);

  async function gestisciBozza(id: string, azione: "conferma" | "annulla") {
    aggiornaBozze(new Map([[id, { stato: "invio" }]]));
    const res = await fetch(`/api/assistente/bozze/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ azione }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { stato?: StatoBozza; messaggio?: string; error?: string } | undefined;
    if (res?.ok && json?.stato) {
      aggiornaBozze(new Map([[id, { stato: json.stato, messaggio: json.messaggio }]]));
      if (json.stato === "confermata" && json.messaggio) mostraToast({ testo: json.messaggio });
      router.refresh();
    } else {
      // 409: già chiusa, ma non si sa se confermata o annullata: mai dire "Salvata".
      aggiornaBozze(new Map([[id, { stato: res?.status === 409 ? "gestita" : "in_attesa" }]]));
      if (res?.status !== 409) setErrore(json?.error ?? "Non sono riuscito a salvarla, riprova.");
    }
  }

  // Spuntino o merenda? Si sceglie sulla card, prima di confermare.
  async function cambiaMomento(b: Bozza, momento: Momento) {
    if (b.momento === momento) return;
    aggiornaBozze(new Map([[b.id, { stato: "invio" as const, momento }]]));
    const res = await fetch(`/api/assistente/bozze/${b.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ azione: "momento", momento }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { riepilogo?: string } | undefined;
    if (res?.ok && json?.riepilogo) aggiornaBozze(new Map([[b.id, { stato: "in_attesa" as const, riepilogo: json.riepilogo }]]));
    else {
      aggiornaBozze(new Map([[b.id, { stato: res?.status === 409 ? ("gestita" as const) : ("in_attesa" as const), momento: b.momento }]]));
      if (res?.status !== 409) setErrore("Non sono riuscito a cambiare il pasto, riprova.");
    }
  }

  function tapCerchio() {
    if (voce.fase === "spento") void voce.avvia();
    else if (voce.fase === "parlo") voce.interrompi();
    else voce.ferma();
  }

  function nuovaConversazione() {
    voce.ferma();
    storiaRef.current = [];
    scartaDettato();
    setMessaggi([]);
    setErrore(null);
  }

  function inviaScritto(e: React.FormEvent) {
    e.preventDefault();
    const testo = bozza.trim();
    if (!testo) return;
    setBozza("");
    void voce.inviaTesto(testo);
  }

  return (
    <div
      className={inSheet ? "flex h-full min-h-0 flex-col" : "flex min-h-[calc(100dvh-12rem)] flex-1 flex-col md:min-h-[70vh]"}
    >
      <div className={st.testata}>
        {/* A chat vuota la sfera è quella grande al centro: mai due insieme. */}
        {messaggi.length > 0 || dettato ? (
          <span ref={sferaRef} className={st.sfera} data-fase={voce.fase} style={{ width: 40, height: 40 }} aria-hidden />
        ) : null}
        <div className="min-w-0 flex-1">
          <span className={st.nome}>Radar</span>
          <span className={st.stato} aria-live="polite">
            {/* Una riga sola: se andasse a capo sposterebbe tutta la chat a ogni cambio. */}
            {voce.supportato ? ETICHETTE[voce.fase].split(" · ")[0] : "Scrivi qui sotto"}
          </span>
        </div>
        <button
          type="button"
          className={st.icona}
          onClick={voce.cambiaVoce}
          aria-label={voce.voceAttiva ? "Disattiva le risposte a voce" : "Attiva le risposte a voce"}
          aria-pressed={voce.voceAttiva}
        >
          {voce.voceAttiva ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button type="button" className={st.icona} onClick={nuovaConversazione} aria-label="Nuova conversazione" disabled={messaggi.length === 0 && !attiva}>
          <RotateCcw className="h-5 w-5" />
        </button>
        {onChiudi ? (
          <button type="button" onClick={onChiudi} className={st.icona} aria-label="Chiudi">
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <div
        data-fb-area="assistente.conversazione"
        className={st.conversazione}
        onPointerDown={inSheet ? (e) => e.stopPropagation() : undefined}
      >
        {messaggi.length === 0 && !dettato ? (
          <div className={st.vuoto}>
            <span ref={sferaRef} className={st.sfera} data-fase={voce.fase} style={{ width: 96, height: 96 }} aria-hidden />
            <p className={st.saluto}>Cosa ti serve?</p>
            <p className={`${st.invito} max-w-xs text-[15px] text-muted`}>Parla o scrivi come faresti con una persona.</p>
            <div className={st.chips}>
              {ESEMPI.map((es, i) => (
                <button key={es.testo} type="button" className={st.chip} style={{ animationDelay: `${60 + i * 20}ms` }} onClick={() => void voce.inviaTesto(es.testo)}>
                  <span aria-hidden>{es.emoji}</span>
                  <span>{es.etichetta}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className={st.messaggi} aria-live="polite">
            {messaggi.map((m) => (
              <li key={m.id} className="flex flex-col gap-2">
                <p className={`importo ${m.ruolo === "user" ? st.mio : st.suo}`}>{m.testo}</p>
                {m.bozze?.map((b) => (
                  <div key={b.id} data-fb-area="assistente.bozza" className={st.bozza}>
                    <p className="importo">{b.riepilogo}</p>
                    {b.stato === "confermata" ? (
                      <p className="mt-2 flex items-center gap-1 text-entrata">
                        <Check className="h-4 w-4 shrink-0" /> {b.messaggio ?? "Salvata"}
                      </p>
                    ) : b.stato === "annullata" ? (
                      <p className="mt-2 text-[#a3a3a3]">Annullata</p>
                    ) : b.stato === "gestita" ? (
                      <p className="mt-2 text-[#a3a3a3]">Già gestita: controlla nella sua sezione</p>
                    ) : (
                      <>
                      {b.momento && (
                        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quale pasto">
                          {MOMENTI.map((m) => (
                            <button
                              key={m.chiave}
                              type="button"
                              aria-pressed={b.momento === m.chiave}
                              disabled={b.stato === "invio"}
                              onClick={() => void cambiaMomento(b, m.chiave)}
                              className={`min-h-[44px] rounded-full border px-3 text-[15px] ${b.momento === m.chiave ? "border-accent bg-accent text-accent-foreground" : "border-border text-muted"}`}
                            >
                              {m.etichetta}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="btn-primary" disabled={b.stato === "invio"} onClick={() => void gestisciBozza(b.id, "conferma")}>
                          <Check className="h-4 w-4" /> Conferma
                        </button>
                        <button type="button" className="btn-secondary" disabled={b.stato === "invio"} onClick={() => void gestisciBozza(b.id, "annulla")}>
                          <X className="h-4 w-4" /> Annulla
                        </button>
                      </div>
                      </>
                    )}
                  </div>
                ))}
              </li>
            ))}
            {dettato && (
              <li className="flex flex-col">
                <p className={`importo ${st.mio} ${st.dettato}`}>{dettato}…</p>
              </li>
            )}
          </ul>
        )}
        <div ref={fondoRef} />
      </div>

      <div data-fb-area="assistente.controlli" className={st.barra}>
        {errore ? (
          <p role="alert" className={st.errore}>
            {errore}
          </p>
        ) : null}
        <form onSubmit={inviaScritto} className={st.campo}>
          <input
            value={bozza}
            onChange={(e) => setBozza(e.target.value)}
            // Scrivere e parlare insieme non ha senso: toccando la barra il microfono si chiude.
            onFocus={() => {
              if (voce.fase === "avvio" || voce.fase === "ascolto" || voce.fase === "registro") voce.ferma();
            }}
            placeholder="Chiedi a Radar…"
            enterKeyHint="send"
            aria-label="Messaggio"
          />
          {bozza.trim() ? (
            <button type="submit" className={st.invia} aria-label="Invia">
              <Send className="h-5 w-5" />
            </button>
          ) : voce.supportato ? (
            <button type="button" onClick={tapCerchio} aria-label={ETICHETTE[voce.fase]} className={st.microfono} data-attivo={attiva}>
              {attiva ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-5 w-5" />}
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}
