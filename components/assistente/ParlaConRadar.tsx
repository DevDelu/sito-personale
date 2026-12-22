"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Mic, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { useConversazioneVocale, type FaseVoce, type RispostaTurno } from "@/hooks/useConversazioneVocale";
import { useWakeLock } from "@/hooks/useWakeLock";
import { MAX_TURNI, type Turno } from "@/lib/assistente/storia";
import type { AttritoEvento } from "@/lib/feedback/types";
import st from "./assistente.module.css";

type StatoBozza = "in_attesa" | "confermata" | "annullata" | "invio" | "gestita";
type Bozza = { id: string; riepilogo: string; stato: StatoBozza };
type Messaggio = { id: number; ruolo: "user" | "assistant"; testo: string; bozze?: Bozza[] };

// Voci selezionabili della chat vuota: un tocco manda la frase.
const ESEMPI = [
  { emoji: "🍽️", etichetta: "Registra un pasto", testo: "Voglio registrare un pasto" },
  { emoji: "💸", etichetta: "Segna una spesa", testo: "Devo segnare una spesa" },
  { emoji: "📊", etichetta: "Quanto ho speso questo mese?", testo: "Quanto ho speso questo mese?" },
  { emoji: "🔥", etichetta: "Calorie di oggi", testo: "Quante calorie ho mangiato oggi?" },
  { emoji: "📈", etichetta: "Come va il portafoglio?", testo: "Come va il portafoglio?" },
  { emoji: "🛠️", etichetta: "Segnala un problema", testo: "Voglio segnalare un problema nell'app" },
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
  const [messaggi, setMessaggi] = useState<Messaggio[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [bozza, setBozza] = useState("");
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

  const aggiornaBozze = useCallback((ids: Map<string, StatoBozza>) => {
    setMessaggi((prev) =>
      prev.map((m) =>
        m.bozze?.some((b) => ids.has(b.id))
          ? { ...m, bozze: m.bozze.map((b) => (ids.has(b.id) ? { ...b, stato: ids.get(b.id)! } : b)) }
          : m
      )
    );
  }, []);

  const invia = useCallback(
    async (dati: { audio?: Blob; nomeFile?: string; testo?: string }): Promise<RispostaTurno | null> => {
      setErrore(null);
      const form = new FormData();
      if (dati.audio) form.append("audio", dati.audio, dati.nomeFile ?? "voce.webm");
      if (dati.testo) {
        form.append("testo", dati.testo);
        aggiungi({ ruolo: "user", testo: dati.testo });
      }
      form.append("storia", JSON.stringify(storiaRef.current));
      form.append("bozzeViste", JSON.stringify(bozzeVisteRef.current));
      if (pagina) form.append("pagina", pagina);
      if (attrito) form.append("attrito", JSON.stringify(attrito));

      const res = await fetch("/api/assistente/parla", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as Partial<RispostaTurno> & { error?: string; vuoto?: boolean };
      if (!res.ok) throw new Error(json.error ?? "Qualcosa è andato storto.");
      if (json.vuoto || !json.risposta || !json.richiesta) return null;

      const r = json as RispostaTurno;
      if (r.trascrizione) aggiungi({ ruolo: "user", testo: r.trascrizione });
      aggiungi({
        ruolo: "assistant",
        testo: r.risposta,
        bozze: r.bozze.map((b) => ({ ...b, stato: "in_attesa" as const })),
      });
      if (r.bozzeChiuse.length) aggiornaBozze(new Map(r.bozzeChiuse.map((b) => [b.id, b.stato])));
      storiaRef.current = [
        ...storiaRef.current,
        { role: "user" as const, content: r.richiesta },
        { role: "assistant" as const, content: r.risposta },
      ].slice(-MAX_TURNI);
      return r;
    },
    [aggiungi, aggiornaBozze, pagina, attrito]
  );

  const voce = useConversazioneVocale({ invia, onErrore: setErrore });
  const attiva = voce.fase !== "spento";
  // iOS non riduce dvh quando si apre la tastiera: nello sheet l'altezza segue
  // il viewport visibile, così la barra di scrittura resta sopra la tastiera.
  const [altezzaVisibile, setAltezzaVisibile] = useState<number | null>(null);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!inSheet || !vv) return;
    const aggiorna = () => setAltezzaVisibile(Math.round(vv.height));
    aggiorna();
    vv.addEventListener("resize", aggiorna);
    return () => vv.removeEventListener("resize", aggiorna);
  }, [inSheet]);
  useWakeLock(attiva);

  useEffect(() => {
    fondoRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messaggi, voce.fase]);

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
    aggiornaBozze(new Map([[id, "invio"]]));
    const res = await fetch(`/api/assistente/bozze/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ azione }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { stato?: StatoBozza; error?: string } | undefined;
    if (res?.ok && json?.stato) aggiornaBozze(new Map([[id, json.stato]]));
    else {
      // 409: già chiusa, ma non si sa se confermata o annullata: mai dire "Salvata".
      aggiornaBozze(new Map([[id, res?.status === 409 ? "gestita" : "in_attesa"]]));
      if (res?.status !== 409) setErrore(json?.error ?? "Non sono riuscito a salvarla, riprova.");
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

  const scala = 1 + (voce.fase === "ascolto" || voce.fase === "registro" ? voce.livello * 0.35 : 0);

  return (
    <div
      style={inSheet && altezzaVisibile ? { maxHeight: altezzaVisibile - 32 } : undefined}
      className={inSheet ? "flex h-full min-h-0 flex-col" : "flex min-h-[calc(100dvh-12rem)] flex-1 flex-col md:min-h-[70vh]"}
    >
      <div className={st.testata}>
        <span className={st.sfera} data-fase={voce.fase} style={{ width: 40, height: 40, transform: `scale(${scala})` }} aria-hidden />
        <div className="min-w-0 flex-1">
          <span className={st.nome}>Radar</span>
          <span className={st.stato} aria-live="polite">
            {voce.supportato ? ETICHETTE[voce.fase] : "Scrivi qui sotto"}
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
        {messaggi.length === 0 ? (
          <div className={st.vuoto}>
            <span className={st.sfera} data-fase={voce.fase} style={{ width: 96, height: 96, transform: `scale(${scala})` }} aria-hidden />
            <p className={st.saluto}>Cosa ti serve?</p>
            <p className="max-w-xs text-[15px] text-[#a3a3a3]">Parla o scrivi come faresti con una persona.</p>
            <div className={st.chips}>
              {ESEMPI.map((es, i) => (
                <button key={es.testo} type="button" className={st.chip} style={{ animationDelay: `${80 + i * 40}ms` }} onClick={() => void voce.inviaTesto(es.testo)}>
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
                        <Check className="h-4 w-4" /> Salvata
                      </p>
                    ) : b.stato === "annullata" ? (
                      <p className="mt-2 text-[#a3a3a3]">Annullata</p>
                    ) : b.stato === "gestita" ? (
                      <p className="mt-2 text-[#a3a3a3]">Già gestita: controlla nella sua sezione</p>
                    ) : (
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="btn-primary" disabled={b.stato === "invio"} onClick={() => void gestisciBozza(b.id, "conferma")}>
                          <Check className="h-4 w-4" /> Conferma
                        </button>
                        <button type="button" className="btn-secondary" disabled={b.stato === "invio"} onClick={() => void gestisciBozza(b.id, "annulla")}>
                          <X className="h-4 w-4" /> Annulla
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </li>
            ))}
            {voce.fase === "penso" ? (
              <li className={st.puntini}>
                <span className="sr-only">Sto pensando</span>
                <span aria-hidden />
                <span aria-hidden />
                <span aria-hidden />
              </li>
            ) : null}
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
              if (voce.fase === "ascolto" || voce.fase === "registro") voce.ferma();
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
              {attiva && <span className={st.alone} style={{ transform: `scale(${scala * 1.15})` }} aria-hidden />}
              {attiva ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-5 w-5" />}
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}
