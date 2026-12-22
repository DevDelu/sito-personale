"use client";

import { useSyncExternalStore } from "react";
import { tocca } from "@/lib/haptics";
import { Interruttore } from "./Interruttore";

const CHIAVE = "vibrazione";

// Interruttore del tocco aptico: salvato solo in localStorage di questo dispositivo.
const ascoltatori = new Set<() => void>();

function iscrivi(cb: () => void) {
  ascoltatori.add(cb);
  return () => {
    ascoltatori.delete(cb);
  };
}

function leggi(): boolean {
  try {
    return window.localStorage.getItem(CHIAVE) !== "off";
  } catch {
    return true;
  }
}

export function VibrazioneSettings() {
  const attiva = useSyncExternalStore(iscrivi, leggi, () => true);

  function cambia() {
    const nuova = !attiva;
    try {
      window.localStorage.setItem(CHIAVE, nuova ? "on" : "off");
    } catch {
      // vale solo per questa visita
    }
    ascoltatori.forEach((cb) => cb());
    if (nuova) tocca();
  }

  return <Interruttore etichetta="Tocco aptico" attivo={attiva} onCambia={cambia} />;
}
