"use client";

import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/ui/Sheet";
import { correggiRicorrente, ripristinaRicorrente, type EsitoRicorrente } from "@/app/(private)/spese/ricorrenti-actions";
import { formatCurrency } from "@/lib/spese-utils";
import type { Cadenza, Ricorrente } from "@/lib/spese/ricorrenti";
import { mostraToast } from "@/lib/toast/bus";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import { ETICHETTA_CADENZA, formatDataRicorrente } from "./RecurringCard";

export function RicorrenteSheet({
  r,
  nascosta,
  modificabile,
  altre,
  onClose,
}: {
  r: Ricorrente;
  nascosta: boolean;
  modificabile: boolean;
  // Altri esercenti a cui unirla, se è la stessa spesa con un altro nome.
  altre: { chiave: string; titolo: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(r.titolo);
  const [importo, setImporto] = useState(String(r.importoTipico).replace(".", ","));
  const [cadenza, setCadenza] = useState<Cadenza>(r.cadenza);
  const [prossima, setProssima] = useState(r.prossimaData);
  const [unisciA, setUnisciA] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  async function esegui(fn: () => Promise<EsitoRicorrente>, fatto: string) {
    setInCorso(true);
    setErrore(null);
    try {
      const esito = await fn();
      if (esito.error) return setErrore(esito.error);
      mostraToast({ testo: fatto });
      router.refresh();
      onClose();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setInCorso(false);
    }
  }

  // Si salva solo ciò che è cambiato: il resto continua a seguire i movimenti.
  function correzione(nascondi: boolean) {
    const n = Number(importo.trim().replace(",", "."));
    return {
      chiave: r.chiave,
      nome: nome.trim() !== r.titolo ? nome.trim() : (r.correzione?.nome ?? null),
      importo: n !== r.importoTipico ? n : (r.correzione?.importo ?? null),
      cadenza: cadenza !== r.cadenza ? cadenza : (r.correzione?.cadenza ?? null),
      // Cambiando solo la cadenza, la data si ricalcola da sé.
      prossima: prossima !== r.prossimaData ? prossima : cadenza !== r.cadenza ? null : (r.correzione?.prossima ?? null),
      nascosta: nascondi,
      aggiunta: !nascondi && !!(r.abituale || r.correzione?.aggiunta),
      unita_a: null,
    };
  }

  return (
    <Sheet onClose={onClose} area="spese.ricorrente" chiudiSuSfondo={false} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <form
        className="flex flex-col gap-4"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void esegui(
            () => correggiRicorrente({ ...correzione(false), unita_a: unisciA || null }),
            unisciA ? "Unita all'altra spesa" : "Ricorrente aggiornata"
          );
        }}
      >
        <TestataFoglio titolo={r.titolo} onIndietro={onClose} />

        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] text-muted">
            {r.occorrenze} addebiti{r.occorrenze > r.addebiti.length ? `, gli ultimi ${r.addebiti.length}` : ""}:
          </p>
          <ul className="flex flex-col divide-y divide-[var(--app-hairline)]">
            {r.addebiti.map((a, i) => (
              <li key={`${a.data}-${i}`} className="flex justify-between py-1.5 text-[15px]">
                <span>{formatDataRicorrente(a.data)}</span>
                <span className="importo font-figures">{formatCurrency(a.importo)}</span>
              </li>
            ))}
          </ul>
        </div>

        {!modificabile ? (
          <p className="text-[15px] text-muted">Per modificarla manca la migration 048 su Supabase.</p>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Nome</span>
              <input className="field-input" required maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-sm font-medium">{r.abituale ? "Al mese (€)" : "Importo (€)"}</span>
                <input className="field-input" required inputMode="decimal" value={importo} onChange={(e) => setImporto(e.target.value)} />
              </label>
              {!r.abituale && (
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-sm font-medium">Cadenza</span>
                  <select className="field-input" value={cadenza} onChange={(e) => setCadenza(e.target.value as Cadenza)}>
                    {(Object.keys(ETICHETTA_CADENZA) as Cadenza[]).map((c) => (
                      <option key={c} value={c}>
                        {ETICHETTA_CADENZA[c]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {!r.abituale && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Prossima spesa</span>
                <input className="field-input" type="date" required value={prossima} onChange={(e) => setProssima(e.target.value)} />
              </label>
            )}
            {altre.length > 0 && !nascosta && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">È la stessa spesa di…</span>
                <select className="field-input" value={unisciA} onChange={(e) => setUnisciA(e.target.value)}>
                  <option value="">No, è una spesa a sé</option>
                  {altre.map((a) => (
                    <option key={a.chiave} value={a.chiave}>
                      {a.titolo}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {errore && (
              <p role="alert" className="text-[15px] text-spesa">
                {errore}
              </p>
            )}
            {r.correzione && (
              <button
                type="button"
                className="min-h-11 text-[15px] font-medium text-accent"
                disabled={inCorso}
                onClick={() => void esegui(() => ripristinaRicorrente(r.chiave), "Tornata ai valori trovati da Radar")}
              >
                Usa i valori trovati da Radar
              </button>
            )}
            {/* I movimenti già registrati non cambiano. */}
            <PiedeFoglio>
              {!nascosta && (
                <button
                  type="button"
                  className="btn-secondary mr-auto text-spesa"
                  disabled={inCorso}
                  onClick={() => void esegui(() => correggiRicorrente(correzione(true)), "Tolta dalle ricorrenti")}
                >
                  Togli
                </button>
              )}
              <button type="submit" className="btn-primary" disabled={inCorso}>
                {nascosta ? "Rimetti nell'elenco" : "Salva"}
              </button>
            </PiedeFoglio>
          </>
        )}
      </form>
    </Sheet>
  );
}
