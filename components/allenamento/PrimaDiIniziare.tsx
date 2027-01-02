"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { BarraConferma } from "@/components/ui/Comandi";
import { CONSIGLI_SCHEDA } from "@/lib/allenamento/consigli";
import { blocchiDi, durataMinuti, giriDi, obiettivo, pausaGiroDi } from "@/lib/allenamento/passi";
import { RITMI_CORDA, haCordaAGiri, type RitmoCorda } from "@/lib/allenamento/ritmo-corda";
import { COUNTDOWN_SECONDS_OPTIONS, type CountdownSeconds } from "@/lib/allenamento/countdown-prefs";
import { impostaVoce, parla, seguiVoce, voceAccesa, voceAccesaServer } from "@/lib/allenamento/voce-trainer";
import type { Scheda, SchedaEsercizioConNome } from "@/lib/allenamento/types";
import { ConsigliEsercizio } from "./ConsigliEsercizio";
import { Figura } from "./Figura";
import s from "./guidata.module.css";

// La scheda prima di partire: cosa c'è dentro, come si fa ogni esercizio, consigli.
export function PrimaDiIniziare({
  scheda,
  righe,
  ripresa,
  ritmo,
  onRitmo,
  preparazione,
  onPreparazione,
  onInizia,
}: {
  scheda: Scheda;
  righe: SchedaEsercizioConNome[];
  ripresa: boolean;
  ritmo: RitmoCorda;
  onRitmo: (r: RitmoCorda) => void;
  preparazione: CountdownSeconds;
  onPreparazione: (s: CountdownSeconds) => void;
  onInizia: () => void;
}) {
  const [aperto, setAperto] = useState<SchedaEsercizioConNome | null>(null);
  const voce = useSyncExternalStore(seguiVoce, voceAccesa, voceAccesaServer);
  const tipo = scheda.tipo ?? "allenamento";

  return (
    <div className="flex flex-col gap-4 pb-24 md:mx-auto md:w-full md:max-w-xl">
      <PageHeader title={scheda.nome} parent={{ href: "/allenamenti", label: "Allenamenti" }} />
      <h1 className="hidden font-display text-2xl font-semibold md:block">{scheda.nome}</h1>
      <p className="text-muted">
        Circa {durataMinuti(righe)} minuti.{scheda.descrizione ? ` ${scheda.descrizione.replace(/\.$/, "")}.` : ""}
      </p>

      {haCordaAGiri(righe) && (
        <div role="group" aria-label="Ritmo della corda" className={s.scelta}>
          {RITMI_CORDA.map((r) => (
            <button key={r.chiave} type="button" aria-pressed={ritmo === r.chiave} onClick={() => onRitmo(r.chiave)}>
              {r.nome}
              <span>{r.testo}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        role="switch"
        aria-checked={voce}
        onClick={() => {
          impostaVoce(!voce);
          parla("Ciao Lorenzo, ti seguo io.");
        }}
        className="card flex min-h-14 flex-col items-start p-4 text-left"
      >
        <span className="font-semibold">Voce del trainer: {voce ? "accesa" : "spenta"}</span>
        <span className="text-[15px] text-muted">Ti parla durante l&apos;esercizio, così non guardi lo schermo</span>
      </button>

      <details className="card p-4">
        <summary className="cursor-pointer py-1 font-semibold">Consigli del trainer</summary>
        <dl className="mt-2 flex flex-col gap-3">
          {CONSIGLI_SCHEDA[tipo].map((c) => (
            <div key={c.titolo}>
              <dt className="font-semibold">{c.titolo}</dt>
              <dd className="text-[15px] text-muted">{c.testo}</dd>
            </div>
          ))}
        </dl>
      </details>

      {blocchiDi(righe).map((b) => {
        const giri = giriDi(b.righe);
        const pausa = pausaGiroDi(b.righe);
        return (
          <section key={b.nome} className="card p-4">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h2 className="text-[22px]">{b.nome}</h2>
              {giri !== null && giri > 1 && <span className="shrink-0 text-[15px] text-muted">{giri} giri</span>}
            </div>
            {b.righe.map((r) => (
              <button key={r.id} type="button" onClick={() => setAperto(r)} className={s.riga}>
                <span className={s.mini}>
                  <Figura nome={r.esercizio_nome} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block leading-tight">{r.esercizio_nome}</b>
                  <span className="text-[15px] text-muted">
                    {!giri && r.target_serie && r.target_serie > 1 ? `${r.target_serie} serie, ` : ""}
                    {obiettivo(r)}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              </button>
            ))}
            {pausa > 0 && giri !== null && giri > 1 && <p className="mt-1 text-[15px] text-muted">{pausa} secondi di pausa a fine giro</p>}
          </section>
        );
      })}

      <div className="flex flex-col gap-2">
        <span className="text-[15px] text-muted">Secondi per metterti in posizione</span>
        <div className="flex gap-2">
          {COUNTDOWN_SECONDS_OPTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onPreparazione(sec)}
              aria-pressed={preparazione === sec}
              className={`min-h-11 flex-1 rounded-full text-[15px] font-medium ${preparazione === sec ? "bg-accent text-accent-foreground" : "bg-[var(--app-velo)] text-muted"}`}
            >
              {sec} s
            </button>
          ))}
        </div>
      </div>

      <BarraConferma>
        <button type="button" onClick={onInizia} className="btn-primary" style={{ background: "var(--tipo-pulsante, linear-gradient(135deg, #7e2537, #c2405c))" }}>
          {ripresa ? "Riprendi" : "Inizia"}
        </button>
      </BarraConferma>

      {aperto && <ConsigliEsercizio nome={aperto.esercizio_nome} nota={aperto.note} azione="Chiudi" onChiudi={() => setAperto(null)} />}
    </div>
  );
}
