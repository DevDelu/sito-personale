"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// Aprendo l'Agenda si scaricano le novità da Google, se l'ultima sincronizzazione
// ha più di 15 minuti (soglia del Budget Vercel). Nessun output: se fallisce restano
// i dati salvati, e il pulsante in alto dice cosa non va.
const SOGLIA_MS = 15 * 60 * 1000;

export function SyncAllApertura({ ultimoSync }: { ultimoSync: string | null }) {
  const router = useRouter();
  const fatto = useRef(false);
  useEffect(() => {
    if (fatto.current || (ultimoSync && Date.now() - Date.parse(ultimoSync) < SOGLIA_MS)) return;
    fatto.current = true;
    fetch("/api/agenda/sync", { method: "POST" })
      .then(() => router.refresh())
      .catch(() => {});
  }, [ultimoSync, router]);
  return null;
}
