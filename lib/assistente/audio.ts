"use client";

// Sblocco dell'audio per la conversazione a voce. iOS concede AudioContext
// "running" e sintesi vocale solo se partono dentro un gesto dell'utente: lo fa il
// tocco sul microfono (hooks/useConversazioneVocale.ts). Aprire l'assistente non
// tocca né audio né microfono (23/12/2026): rallentava l'animazione e iOS chiedeva
// il permesso anche a chi voleva solo scrivere.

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
