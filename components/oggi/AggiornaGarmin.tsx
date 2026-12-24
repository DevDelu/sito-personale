"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { aggiornaGarmin } from "@/app/(private)/altro/collegamenti/actions";
import v from "./vita.module.css";

// Aprendo Salute si aggiorna da solo se l'ultima lettura ha più di un'ora: il sonno
// della notte arriva quando l'orologio si sincronizza al mattino. Si vede solo un errore.
const SOGLIA_MS = 60 * 60 * 1000;

export function AggiornaGarmin({ ultimo }: { ultimo: string | null }) {
  const router = useRouter();
  const [errore, setErrore] = useState("");
  const partito = useRef(false);

  useEffect(() => {
    if (partito.current || (ultimo && Date.now() - Date.parse(ultimo) < SOGLIA_MS)) return;
    partito.current = true;
    aggiornaGarmin()
      .then((r) => {
        if (r.error) setErrore(r.error);
        router.refresh();
      })
      .catch(() => {});
  }, [ultimo, router]);

  return errore ? (
    <p role="status" className={v.sottotitolo}>
      {errore}
    </p>
  ) : null;
}
