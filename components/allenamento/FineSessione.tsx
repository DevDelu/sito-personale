"use client";

import { useState } from "react";
import { terminaSessione } from "@/app/(private)/allenamenti/actions";
import { commentoFinale, type SerieFatta } from "@/lib/allenamento/consigli";
import { dimenticaInizio } from "@/lib/allenamento/inizio-sessione";
import type { SchedaEsercizioConNome, TipoScheda } from "@/lib/allenamento/types";
import { BarraConferma } from "@/components/ui/Comandi";
import { Figura } from "./Figura";
import s from "./guidata.module.css";

const TITOLI: Record<TipoScheda, string> = {
  allenamento: "Allenamento finito",
  mobilita: "Mobilità finita",
  viso: "Viso finito",
  meditazione: "Meditazione finita",
};
const FIGURE: Record<TipoScheda, string> = {
  allenamento: "Shoulder press",
  mobilita: "Body waves",
  viso: "Guance, sorriso largo",
  meditazione: "Segui il respiro",
};
const SENSAZIONI = ["Dura", "Fatica", "Giusta", "Bene", "Al top"];

export function FineSessione({
  sessioneId,
  tipo,
  righe,
  fatte,
  inizioRef,
  nonSalvate,
  sincronizza,
  onDone,
}: {
  sessioneId: string;
  tipo: TipoScheda;
  righe: SchedaEsercizioConNome[];
  fatte: SerieFatta[];
  inizioRef: React.RefObject<number | null>;
  nonSalvate: number;
  sincronizza: () => Promise<number>;
  onDone: () => void;
}) {
  const [sensazione, setSensazione] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [avvisato, setAvvisato] = useState(false);
  const conRip = righe
    .map((r) => ({ id: r.id, nome: r.esercizio_nome, rip: fatte.filter((f) => f.rigaId === r.id && f.rip !== null).map((f) => f.rip) }))
    .filter((r) => r.rip.length > 0);

  async function salva() {
    setPending(true);
    setErrore(null);
    // Un secondo tocco dopo l'avviso termina comunque: un errore permanente non deve
    // chiudere dentro la sessione.
    if ((await sincronizza()) > 0 && !avvisato) {
      setAvvisato(true);
      setPending(false);
      setErrore("Alcune serie non sono ancora salvate. Riprova con la rete: se tocchi di nuovo termini senza, e non finiranno nello storico.");
      return;
    }
    const da = inizioRef.current;
    let res;
    try {
      res = await terminaSessione(sessioneId, {
        durata_min: da ? Math.max(1, Math.round((Date.now() - da) / 60000)) : null,
        sensazione,
        note: note || null,
      });
    } catch {
      res = { error: "Non salvato: controlla la connessione e riprova." };
    }
    setPending(false);
    if (res?.error) return setErrore(res.error);
    dimenticaInizio(sessioneId, () => window.localStorage);
    inizioRef.current = null;
    onDone();
  }

  return (
    <div className="flex flex-col gap-4 pt-[env(safe-area-inset-top)] pb-24 md:mx-auto md:w-full md:max-w-xl">
      <section className="card flex flex-col items-center gap-2 p-5">
        <h1 className={s.nome}>{TITOLI[tipo]}</h1>
        <div className="w-full max-w-[240px]">
          <Figura nome={FIGURE[tipo]} />
        </div>
      </section>
      <div className={s.consiglio} style={{ minHeight: 0 }}>
        <b>Il trainer</b>
        {commentoFinale(tipo, righe, fatte)}
      </div>
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-[22px]">Com&apos;è andata?</h2>
        <div className={s.faccine}>
          {SENSAZIONI.map((nome, i) => (
            <button key={nome} type="button" aria-pressed={sensazione === i + 1} onClick={() => setSensazione(i + 1)}>
              <b>{i + 1}</b>
              {nome}
            </button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota, se vuoi" aria-label="Nota" rows={2} className="field-input w-full" />
      </section>
      {conRip.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-1 text-[22px]">Cosa hai fatto</h2>
          {conRip.map((r) => (
            <div key={r.id} className={s.riga}>
              <b className="min-w-0 flex-1">{r.nome}</b>
              <span>{r.rip.join(", ")}</span>
            </div>
          ))}
        </section>
      )}
      {nonSalvate > 0 && !errore && (
        <p role="status" className="text-spesa">
          Serie da salvare: {nonSalvate}
        </p>
      )}
      {errore && (
        <p role="alert" className="text-spesa">
          {errore}
        </p>
      )}
      <BarraConferma>
        <button type="button" onClick={salva} disabled={pending} className="btn-primary" style={{ background: "var(--tipo-pulsante, linear-gradient(135deg, #7e2537, #c2405c))" }}>
          {pending ? "Salvo..." : "Salva"}
        </button>
      </BarraConferma>
    </div>
  );
}
