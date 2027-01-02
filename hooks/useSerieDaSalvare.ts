"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { salvaLogSerie } from "@/app/(private)/allenamenti/actions";
import { creaCodaSerie, type SerieInSospeso } from "@/lib/allenamento/coda-serie";

// Ogni serie va prima in coda sul telefono e poi al server: se manca la rete o iOS
// chiude la pagina non si perde, e si ritenta quando torna la rete o l'app davanti.
export function useSerieDaSalvare(sessioneId: string) {
  const [coda] = useState(() => creaCodaSerie(sessioneId, () => (typeof window === "undefined" ? null : window.localStorage)));
  const [nonSalvate, setNonSalvate] = useState(0);
  const giroInCorso = useRef<Promise<number> | null>(null);

  // Un solo giro alla volta, in ordine. Una serie rifiutata dal server non ferma le
  // altre; senza rete sì. Restituisce quante ne restano.
  const sincronizza = useCallback((): Promise<number> => {
    giroInCorso.current ??= (async () => {
      await null; // il ref va assegnato prima che il giro possa liberarlo
      const provate = new Set<string>();
      let serie: SerieInSospeso | undefined;
      while ((serie = coda.leggi().find((s) => !provate.has(s.id)))) {
        provate.add(serie.id);
        try {
          const res = await salvaLogSerie(sessioneId, serie);
          // Corretta mentre partiva: resta in coda, la manda il giro dopo.
          const inviata = serie;
          if (!res?.error && JSON.stringify(coda.leggi().find((s) => s.id === inviata.id)) === JSON.stringify(inviata)) coda.togli(serie.id);
        } catch {
          break;
        }
      }
      giroInCorso.current = null;
      const restano = coda.leggi().length;
      setNonSalvate(restano);
      return restano;
    })();
    return giroInCorso.current;
  }, [coda, sessioneId]);

  useEffect(() => {
    void sincronizza();
    const riprova = () => {
      if (document.visibilityState === "visible") void sincronizza();
    };
    window.addEventListener("online", riprova);
    document.addEventListener("visibilitychange", riprova);
    return () => {
      window.removeEventListener("online", riprova);
      document.removeEventListener("visibilitychange", riprova);
    };
  }, [sincronizza]);

  const salva = useCallback(
    (serie: SerieInSospeso) => {
      coda.aggiungi(serie);
      void sincronizza();
    },
    [coda, sincronizza]
  );
  const inCoda = useCallback(() => coda.leggi(), [coda]);

  return { salva, sincronizza, nonSalvate, inCoda };
}
