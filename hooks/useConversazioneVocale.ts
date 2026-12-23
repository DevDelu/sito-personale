"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OPZIONI_VAD, passoVad, rmsDa, statoIniziale, statoRiapertura, type StatoVad } from "@/lib/assistente/vad";
import { frasiPerVoce } from "@/lib/assistente/voce";
import type { Momento } from "@/lib/alimentazione/momenti";
import { contestoAudio, ritiraMicrofono, sbloccaAudio } from "@/lib/assistente/audio";

// Motore della conversazione a voce di /assistente, tutto nel browser:
// microfono → rilevamento del parlato (lib/assistente/vad.ts) → registrazione
// della frase → POST /api/assistente/parla → lettura della risposta con la
// sintesi vocale di sistema → di nuovo in ascolto. Nessun servizio a
// pagamento: trascrizione e LLM su Groq lato server, voce del telefono.
//
// Su iPhone, con il microfono aperto, iOS manda l'audio nella capsula
// auricolare a volume basso: lì il microfono si chiude mentre Radar parla
// (si interrompe toccando il cerchio). Altrove resta aperto e si può
// interrompere parlando, con una soglia più alta per non sentire l'eco.

export type FaseVoce = "spento" | "avvio" | "ascolto" | "registro" | "penso" | "parlo";

export type RispostaTurno = {
  trascrizione: string | null;
  richiesta: string;
  risposta: string;
  bozze: { id: string; riepilogo: string; momento?: Momento }[];
  bozzeChiuse: { id: string; stato: "confermata" | "annullata"; messaggio?: string }[];
};

type Opzioni = {
  // Invia un turno (audio o testo) e restituisce la risposta, o null se
  // non c'era niente da capire. Fornita dal componente (gestisce la storia).
  invia: (dati: { audio?: Blob; nomeFile?: string; testo?: string }) => Promise<RispostaTurno | null>;
  onErrore: (messaggio: string) => void;
  // Mentre si parla, ogni tanto arriva l'audio registrato fin lì: serve a mostrare
  // le parole già dette. Solo per lo schermo, il turno vero parte a fine frase.
  onParziale?: (dati: { audio: Blob; nomeFile: string }) => void;
  // La frase in corso è stata scartata (era un rumore) o il microfono si è chiuso.
  onScarto?: () => void;
  // Volume del microfono 0..1, 20 volte al secondo: fuori dallo stato React, così
  // la chat non si ridisegna a ogni campione (sul telefono rallentava tutto).
  onLivello?: (livello: number) => void;
};

const TICK_MS = 50;
// A 32 kbit l'AAC di iPhone mangiava le consonanti; una frase resta sotto i 100 KB.
const BIT_AUDIO = 64_000;
// In ascolto senza parlare: la registrazione riparte ogni tanto per non
// inviare minuti di silenzio quando finalmente si parla.
const RIAVVIO_SILENZIO_MS = 15_000;
const MOLTIPLICATORE_ECO = 3;
// Parole a schermo mentre si parla: un giro ogni 2,5 s, al massimo 3 per frase e 6
// al minuto (quota gratuita di Groq: 10 richieste al minuto e 100 al giorno per modello).
const PARZIALE_MS = 2500;
const PARZIALI_PER_FRASE = 3;
const PARZIALI_AL_MINUTO = 6;

function scegliMime(): { mime: string; estensione: string } {
  const candidati: [string, string][] = [
    ["audio/webm;codecs=opus", "webm"],
    ["audio/mp4", "mp4"],
    ["audio/webm", "webm"],
  ];
  for (const [mime, estensione] of candidati) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return { mime, estensione };
  }
  return { mime: "", estensione: "webm" };
}

const nessunaIscrizione = () => () => {};

function isIos(): boolean {
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function vocePreferita(): SpeechSynthesisVoice | null {
  const voci = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("it"));
  // Le voci "enhanced"/"premium" di iOS e quelle Google suonano meglio.
  return (
    voci.find((v) => /premium|enhanced|migliorata/i.test(v.name)) ??
    voci.find((v) => /google/i.test(v.name)) ??
    voci.find((v) => v.localService) ??
    voci[0] ??
    null
  );
}

export function useConversazioneVocale({ invia, onErrore, onParziale, onScarto, onLivello }: Opzioni) {
  const [fase, setFase] = useState<FaseVoce>("spento");
  // Risposte solo scritte finché Lorenzo non accende il volume (23/12/2026).
  const [voceAttiva, setVoceAttiva] = useState(false);
  // Il server non sa cosa supporta il browser: rende "supportato" e il
  // client corregge dopo l'idratazione, senza mismatch.
  const supportato = useSyncExternalStore(
    nessunaIscrizione,
    () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined" && "speechSynthesis" in window,
    () => true
  );

  const faseRef = useRef<FaseVoce>("spento");
  const voceAttivaRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bufferRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const inizioRegistrazioneRef = useRef(0);
  const vadRef = useRef<StatoVad>(statoIniziale());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ultimoTickRef = useRef(0);
  const ultimoRiprovaCtxRef = useRef(0);
  const turnoVoceRef = useRef(0); // invalida gli onend di letture interrotte
  const aperturaRef = useRef(0); // invalida le aperture del microfono superate da una chiusura
  const mimeRef = useRef(scegliMime());
  const micDuranteRispostaRef = useRef(true);
  const inviaRef = useRef(invia);
  const onErroreRef = useRef(onErrore);
  const onLivelloRef = useRef(onLivello);
  const onParzialeRef = useRef(onParziale);
  const onScartoRef = useRef(onScarto);
  const ultimaParzialeRef = useRef(0);
  const parzialiFraseRef = useRef(0);
  const parzialiRef = useRef<number[]>([]);
  const vuoleParzialeRef = useRef(false);

  useEffect(() => {
    inviaRef.current = invia;
    onErroreRef.current = onErrore;
    onLivelloRef.current = onLivello;
    onParzialeRef.current = onParziale;
    onScartoRef.current = onScarto;
  }, [invia, onErrore, onLivello, onParziale, onScarto]);

  const segnaLivello = useCallback((l: number) => onLivelloRef.current?.(l), []);

  const cambiaFase = useCallback((f: FaseVoce) => {
    faseRef.current = f;
    setFase(f);
  }, []);

  // --- Registrazione -------------------------------------------------------

  const avviaRegistrazione = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const vecchio = recorderRef.current;
    if (vecchio && vecchio.state !== "inactive") {
      vecchio.ondataavailable = null;
      vecchio.onstop = null;
      vecchio.stop();
    }
    chunksRef.current = [];
    const { mime } = mimeRef.current;
    const rec = new MediaRecorder(stream, { audioBitsPerSecond: BIT_AUDIO, ...(mime ? { mimeType: mime } : {}) });
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
      if (!vuoleParzialeRef.current || recorderRef.current !== rec) return;
      vuoleParzialeRef.current = false;
      const audio = new Blob(chunksRef.current, { type: rec.mimeType || mimeRef.current.mime });
      onParzialeRef.current?.({ audio, nomeFile: `voce.${mimeRef.current.estensione}` });
    };
    rec.start();
    recorderRef.current = rec;
    inizioRegistrazioneRef.current = performance.now();
  }, []);

  const fermaRegistrazione = useCallback((): Promise<Blob | null> => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    vuoleParzialeRef.current = false;
    if (!rec || rec.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      rec.onstop = () => resolve(new Blob(chunksRef.current, { type: rec.mimeType || mimeRef.current.mime }));
      rec.stop();
    });
  }, []);

  // --- Microfono -----------------------------------------------------------

  // false se nel frattempo il microfono è stato chiuso (sheet chiuso mentre
  // si aspettava il permesso): lo stream appena ottenuto va spento subito.
  const apriMicrofono = useCallback(async (): Promise<boolean> => {
    const apertura = aperturaRef.current;
    const stream = await ritiraMicrofono();
    // Superata da una chiusura, oppure un'altra apertura è arrivata prima
    // (doppio tap su "Interrompi"): un solo stream resta acceso.
    if (apertura !== aperturaRef.current || streamRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    streamRef.current = stream;
    // Contesto condiviso, sbloccato nel tap che ha aperto l'assistente
    // (lib/assistente/audio.ts): creato qui fuori da un gesto, su iOS
    // resterebbe sospeso e il microfono sembrerebbe muto.
    const ctx = audioCtxRef.current ?? contestoAudio() ?? sbloccaAudio() ?? new AudioContext();
    audioCtxRef.current = ctx;
    // Al primo uso il prompt del permesso lascia il contesto sospeso: ora che
    // la cattura è concessa si riprova a riattivarlo, senza aspettare: la
    // registrazione parte comunque e il ciclo di ascolto ci riprova (tick()).
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    analyserRef.current = analyser;
    bufferRef.current = new Float32Array(analyser.fftSize);
    vadRef.current = statoRiapertura(vadRef.current);
    return true;
  }, []);

  const chiudiMicrofono = useCallback(() => {
    aperturaRef.current++;
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.ondataavailable = null;
      rec.onstop = null;
      rec.stop();
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    analyserRef.current = null;
  }, []);

  const tornaInAscolto = useCallback(async () => {
    if (faseRef.current === "spento") return;
    try {
      if (!streamRef.current && !(await apriMicrofono())) return;
      avviaRegistrazione();
      cambiaFase("ascolto");
    } catch {
      chiudiMicrofono(); // niente stream a metà se l'errore arriva dopo il permesso
      onErroreRef.current("Non riesco a riaprire il microfono.");
      cambiaFase("spento");
    }
  }, [apriMicrofono, avviaRegistrazione, cambiaFase, chiudiMicrofono]);

  // --- Voce in uscita ------------------------------------------------------

  const parla = useCallback(
    (testo: string) => {
      const frasi = frasiPerVoce(testo);
      if (!voceAttivaRef.current || frasi.length === 0) {
        void tornaInAscolto();
        return;
      }
      const turno = ++turnoVoceRef.current;
      if (!micDuranteRispostaRef.current) chiudiMicrofono();
      cambiaFase("parlo");
      const voce = vocePreferita();
      window.speechSynthesis.cancel();
      frasi.forEach((frase, i) => {
        const u = new SpeechSynthesisUtterance(frase);
        u.lang = "it-IT";
        u.rate = 1.05;
        if (voce) u.voice = voce;
        if (i === frasi.length - 1) {
          const fine = () => {
            if (turnoVoceRef.current === turno && faseRef.current === "parlo") void tornaInAscolto();
          };
          u.onend = fine;
          u.onerror = fine;
        }
        window.speechSynthesis.speak(u);
      });
    },
    [cambiaFase, chiudiMicrofono, tornaInAscolto]
  );

  const zittisci = useCallback(() => {
    turnoVoceRef.current++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // --- Un turno ------------------------------------------------------------

  const gestisciTurno = useCallback(
    async (dati: { audio?: Blob; nomeFile?: string; testo?: string }) => {
      cambiaFase("penso");
      try {
        const r = await inviaRef.current(dati);
        if (faseRef.current === "spento") return;
        if (!r) {
          void tornaInAscolto();
          return;
        }
        parla(r.risposta);
      } catch (e) {
        onErroreRef.current(e instanceof Error ? e.message : "Qualcosa è andato storto.");
        void tornaInAscolto();
      }
    },
    [cambiaFase, parla, tornaInAscolto]
  );

  const chiudiFrase = useCallback(async () => {
    const blob = await fermaRegistrazione();
    if (!blob || blob.size === 0) {
      void tornaInAscolto();
      return;
    }
    await gestisciTurno({ audio: blob, nomeFile: `voce.${mimeRef.current.estensione}` });
  }, [fermaRegistrazione, gestisciTurno, tornaInAscolto]);

  // --- Ciclo di ascolto ----------------------------------------------------

  const tick = useCallback(() => {
    const analyser = analyserRef.current;
    const buffer = bufferRef.current;
    const ora = performance.now();
    const dt = Math.min(ora - ultimoTickRef.current, 200);
    ultimoTickRef.current = ora;
    const f = faseRef.current;
    if (!analyser || !buffer || (f !== "ascolto" && f !== "registro" && f !== "parlo")) {
      segnaLivello(0);
      return;
    }
    // Contesto ancora sospeso (tipico del primo uso, dopo il permesso): il
    // microfono sembra muto. Si riprova a riattivarlo spesso, senza dare
    // quei campioni vuoti al VAD (falserebbero il rumore di fondo).
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state !== "running") {
      if (ora - ultimoRiprovaCtxRef.current > 300) {
        ultimoRiprovaCtxRef.current = ora;
        void ctx.resume().catch(() => {});
      }
      return;
    }
    analyser.getFloatTimeDomainData(buffer);
    const rms = rmsDa(buffer);
    segnaLivello(Math.min(1, rms * 12));

    const { stato, evento } = passoVad(vadRef.current, rms, dt, OPZIONI_VAD, f === "parlo" ? MOLTIPLICATORE_ECO : 1);
    vadRef.current = stato;

    if (evento === "inizio") {
      if (f === "parlo") {
        // Interrotto a voce: si smette di parlare e si registra subito.
        zittisci();
        avviaRegistrazione();
      }
      ultimaParzialeRef.current = ora;
      parzialiFraseRef.current = 0;
      cambiaFase("registro");
    } else if (evento === "fine" && f === "registro") {
      void chiudiFrase();
    } else if (evento === "scarta" && f === "registro") {
      avviaRegistrazione();
      cambiaFase("ascolto");
      onScartoRef.current?.();
    } else if (f === "registro" && ora - ultimaParzialeRef.current > PARZIALE_MS && parzialiFraseRef.current < PARZIALI_PER_FRASE) {
      ultimaParzialeRef.current = ora;
      parzialiRef.current = parzialiRef.current.filter((t) => ora - t < 60_000);
      if (onParzialeRef.current && parzialiRef.current.length < PARZIALI_AL_MINUTO && recorderRef.current?.state === "recording") {
        parzialiFraseRef.current++;
        parzialiRef.current.push(ora);
        vuoleParzialeRef.current = true;
        recorderRef.current.requestData();
      }
    } else if (f === "ascolto" && stato.msSopra === 0 && ora - inizioRegistrazioneRef.current > RIAVVIO_SILENZIO_MS) {
      // Mai mentre sta iniziando a parlare: si perderebbe la prima parola.
      avviaRegistrazione();
    }
  }, [avviaRegistrazione, cambiaFase, chiudiFrase, segnaLivello, zittisci]);

  // --- Comandi pubblici ----------------------------------------------------

  const ferma = useCallback(() => {
    cambiaFase("spento");
    zittisci();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    chiudiMicrofono();
    segnaLivello(0);
    onScartoRef.current?.();
  }, [cambiaFase, chiudiMicrofono, segnaLivello, zittisci]);

  // Va chiamata dentro un tap: iOS sblocca microfono, audio e sintesi
  // vocale solo a partire da un gesto dell'utente.
  const avvia = useCallback(async (): Promise<boolean> => {
    if (faseRef.current !== "spento") return false;
    cambiaFase("avvio");
    micDuranteRispostaRef.current = !isIos();
    // Sblocco di audio e sintesi vocale (no-op se già fatto nel tap che ha
    // aperto lo sheet).
    sbloccaAudio();
    try {
      if (!(await apriMicrofono())) return false;
    } catch {
      chiudiMicrofono(); // niente stream a metà se l'errore arriva dopo il permesso
      cambiaFase("spento");
      onErroreRef.current("Serve il permesso del microfono: abilitalo nelle impostazioni del browser.");
      return false;
    }
    ultimoTickRef.current = performance.now();
    timerRef.current = setInterval(tick, TICK_MS);
    avviaRegistrazione();
    cambiaFase("ascolto");
    return true;
  }, [apriMicrofono, avviaRegistrazione, cambiaFase, chiudiMicrofono, tick]);

  // Tap sul cerchio mentre Radar parla: basta così, tocca a me.
  const interrompi = useCallback(() => {
    if (faseRef.current !== "parlo") return;
    zittisci();
    void tornaInAscolto();
  }, [tornaInAscolto, zittisci]);

  // Domanda scritta: stesso giro, con risposta a voce solo se la
  // conversazione a voce è accesa.
  const inviaTesto = useCallback(
    async (testo: string) => {
      if (faseRef.current === "spento") {
        try {
          await inviaRef.current({ testo });
        } catch (e) {
          onErroreRef.current(e instanceof Error ? e.message : "Qualcosa è andato storto.");
        }
        return;
      }
      zittisci();
      await fermaRegistrazione();
      await gestisciTurno({ testo });
    },
    [fermaRegistrazione, gestisciTurno, zittisci]
  );

  // L'assistente parla per primo (es. "Cosa stavi facendo?" dopo un
  // errore), poi si mette in ascolto.
  const annuncia = useCallback(
    (testo: string) => {
      if (faseRef.current === "spento") return;
      zittisci();
      void fermaRegistrazione().then(() => parla(testo));
    },
    [fermaRegistrazione, parla, zittisci]
  );

  const cambiaVoce = useCallback(() => {
    voceAttivaRef.current = !voceAttivaRef.current;
    setVoceAttiva(voceAttivaRef.current);
    if (!voceAttivaRef.current && faseRef.current === "parlo") {
      zittisci();
      void tornaInAscolto();
    }
  }, [tornaInAscolto, zittisci]);

  // Uscita dalla pagina o app in background: si chiude tutto (iOS toglie
  // comunque il microfono alle pagine non visibili).
  useEffect(() => {
    const nascosta = () => {
      if (document.visibilityState === "hidden") ferma();
    };
    document.addEventListener("visibilitychange", nascosta);
    return () => {
      document.removeEventListener("visibilitychange", nascosta);
      ferma();
      // Il contesto audio è condiviso (audio.ts) e resta sbloccato per la
      // prossima apertura: non si chiude.
      audioCtxRef.current = null;
    };
  }, [ferma]);

  // Le voci di sistema arrivano in modo asincrono (Chrome): basta chiederle
  // una volta perché getVoices() sia pronto al momento di parlare.
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.getVoices();
  }, []);

  return { fase, voceAttiva, supportato, avvia, ferma, interrompi, inviaTesto, cambiaVoce, annuncia };
}
