"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { aggiungiCompleanni, eliminaCompleanno } from "@/app/(private)/agenda/compleanni/actions";
import { leggiRighe, MESI, type Compleanno } from "@/lib/avvisi/compleanni";

type Riga = Compleanno & { data: string; mancano: number; compie: number | null };
const data = (c: { giorno: number; mese: number; anno: number | null }) => `${c.giorno} ${MESI[c.mese - 1]}${c.anno ? ` ${c.anno}` : ""}`;

// Un compleanno per riga, scritto o dettato: "Giulia 8 gennaio 1999". Così se
// ne inseriscono tanti in una volta; sotto si vede subito come sono stati letti.
export function Compleanni({ oggi, lista }: { oggi: string; lista: Riga[] }) {
  const [testo, setTesto] = useState("");
  const [errore, setErrore] = useState("");
  const [inCorso, avvia] = useTransition();
  const righe = leggiRighe(testo, oggi);
  const valide = righe.flatMap((r) => (r.esito.ok ? [r.esito.valore] : []));
  const sbagliate = righe.length - valide.length;

  function salva() {
    avvia(async () => {
      const r = await aggiungiCompleanni(valide);
      setErrore(r.error ?? "");
      if (!r.error) setTesto("");
    });
  }

  function togli(id: string) {
    avvia(async () => {
      const r = await eliminaCompleanno(id);
      setErrore(r.error ?? r.avviso ?? "");
    });
  }

  return (
    <>
      <form
        data-fb-area="agenda.compleanni.aggiungi"
        className="card flex flex-col gap-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          salva();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[17px] font-medium">Aggiungi compleanni</span>
          <span className="text-[13px] text-muted">Uno per riga. L&apos;anno è facoltativo.</span>
          <textarea
            className="field-input min-h-[104px]"
            rows={3}
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            placeholder={"Giulia 8 gennaio\nMarco 21/02/1998"}
          />
        </label>
        {righe.length > 0 && (
          <ul className="flex flex-col gap-1 text-[15px]">
            {righe.map((r, i) => (
              <li key={i} className={r.esito.ok ? "" : "text-spesa"}>
                {r.esito.ok ? `${r.esito.valore.nome}, ${data(r.esito.valore)}` : `«${r.riga}»: ${r.esito.errore}`}
              </li>
            ))}
          </ul>
        )}
        <button type="submit" className="btn-primary min-h-11" disabled={inCorso || !valide.length || sbagliate > 0}>
          {valide.length > 1 ? `Aggiungi ${valide.length} compleanni` : "Aggiungi"}
        </button>
        {errore && (
          <p role="alert" className="text-[13px] text-spesa">
            {errore}
          </p>
        )}
      </form>

      <section data-fb-area="agenda.compleanni.elenco" className="card p-4">
        <h2 className="text-[22px]" style={{ fontFamily: "var(--app-serif)", fontWeight: 400 }}>
          I prossimi
        </h2>
        {lista.length === 0 ? (
          <p className="pt-2 text-[15px] text-muted">Ancora nessuno: aggiungi il primo qui sopra.</p>
        ) : (
          <ul className="divide-y divide-[var(--app-hairline)]">
            {lista.map((c) => (
              <li key={c.id} className="flex items-center gap-4 py-3">
                <span className="w-14 shrink-0 text-center leading-none">
                  <span className="block text-[28px] text-accent" style={{ fontFamily: "var(--app-serif)" }}>
                    {c.mancano === 0 ? "Oggi" : c.mancano}
                  </span>
                  {c.mancano > 0 && <span className="text-[13px] text-muted">{c.mancano === 1 ? "giorno" : "giorni"}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{c.nome}</span>
                  <span className="block text-[13px] text-muted">
                    {c.giorno} {MESI[c.mese - 1]}
                    {c.compie ? `, compie ${c.compie} ${c.compie === 1 ? "anno" : "anni"}` : ""}
                  </span>
                </span>
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
                  aria-label={`Togli ${c.nome}`}
                  disabled={inCorso}
                  onClick={() => {
                    if (window.confirm(`Togliere il compleanno di ${c.nome}?`)) togli(c.id);
                  }}
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
