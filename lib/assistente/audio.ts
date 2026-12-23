"use client";

// Sblocco dell'audio per la conversazione a voce. iOS concede AudioContext
// "running" e sintesi vocale solo se partono dentro un gesto dell'utente:
// il pulsante centrale della tab bar e l'invito "Qualcosa non va?" chiamano
// sbloccaAudio() nel loro onClick, prima di aprire lo sheet; il motore
// (hooks/useConversazioneVocale.ts) riusa poi lo stesso contesto. Senza,
// il microfono sentirebbe solo silenzio e l'ascolto non partirebbe mai.

let contesto: AudioContext | null = null;

export function sbloccaAudio(): AudioContext | null {
  try {
    contesto ??= new AudioContext();
    if (contesto.state === "suspended") void contesto.resume();
  } catch {
    contesto = null;
  }
  try {
    if ("speechSynthesis" in window) {
      const vuota = new SpeechSynthesisUtterance(" ");
      vuota.volume = 0;
      window.speechSynthesis.speak(vuota);
    }
  } catch {
    // Sintesi non disponibile: si risponderà solo per iscritto.
  }
  return contesto;
}

export function contestoAudio(): AudioContext | null {
  return contesto;
}

export const VINCOLI_MICROFONO: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
};

// Microfono chiesto già nel tap, mentre il pannello si sta ancora aprendo: è la
// parte più lenta dell'avvio. Il motore lo ritira con ritiraMicrofono(); se
// nessuno lo ritira (pannello mai comparso) si spegne da solo.
const SCADENZA_MICROFONO_MS = 8000;
let microfono: Promise<MediaStream> | null = null;

export function preparaMicrofono() {
  if (microfono || !navigator.mediaDevices?.getUserMedia) return;
  const richiesta = navigator.mediaDevices.getUserMedia(VINCOLI_MICROFONO);
  microfono = richiesta;
  richiesta.catch(() => {}); // l'errore lo gestisce chi lo ritira
  setTimeout(() => {
    if (microfono !== richiesta) return;
    microfono = null;
    void richiesta.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
  }, SCADENZA_MICROFONO_MS);
}

export function ritiraMicrofono(): Promise<MediaStream> {
  const pronto = microfono;
  microfono = null;
  return pronto ?? navigator.mediaDevices.getUserMedia(VINCOLI_MICROFONO);
}
