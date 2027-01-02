import Link from "next/link";
import type { CSSProperties } from "react";
import { Dumbbell, Flame, Play, Timer } from "lucide-react";
import s from "@/components/oggi/giornata.module.css";
import a from "./panoramica.module.css";
import { SchedePerTipo, type SchedaDaAvviare } from "./SchedePerTipo";

type Giorno = { data: string; lettera: string; fatto: boolean; programmato: boolean; oggi: boolean; futuro: boolean };
type Scheda = SchedaDaAvviare;


// Prima pagina degli allenamenti nello stile della home: oggi, la settimana,
// la serie e le schede da avviare (stesse funzioni di prima, solo più chiare).
export function PanoramicaAllenamento({
  settimana,
  serie,
  mese,
  impegno,
  schede,
  suggerita,
  daRiprendere,
}: {
  settimana: Giorno[];
  serie: number;
  mese: { sessioni: number; minuti: number; sensazioneMedia: number | null };
  impegno: { titolo: string; orario: string | null } | null;
  schede: Scheda[];
  suggerita: Scheda | null;
  daRiprendere: { id: string; nome: string } | null;
}) {
  const fattaOggi = settimana.find((g) => g.oggi)?.fatto ?? false;
  const fatte = settimana.filter((g) => g.fatto).length;
  const programmate = settimana.filter((g) => g.programmato).length;
  return (
    <div className={s.home}>
      <section data-fb-area="allenamenti.overview.oggi" className={`${s.card} ${s.entra} ${a.hero}`}>
        <span className={a.etichetta}>{fattaOggi ? "Fatto oggi 💪" : impegno ? "Oggi in programma" : "Oggi"}</span>
        <h2 className={a.titolo}>{impegno ? impegno.titolo : fattaOggi ? "Ben fatto" : "Giornata libera"}</h2>
        <p className={s.cardSotto}>
          {impegno?.orario ? `alle ${impegno.orario.slice(0, 5)}` : fattaOggi ? "Sessione registrata." : "Nessun impegno fisso: se ti va, allenati lo stesso."}
        </p>
        {daRiprendere && (
          <Link prefetch={false} href={`/allenamenti/sessione/${daRiprendere.id}`} className={s.pulsante}>
            <Play size={18} aria-hidden="true" /> Riprendi {daRiprendere.nome}
          </Link>
        )}
        {suggerita && !fattaOggi && !daRiprendere && (
          <Link prefetch={false} href={`/allenamenti/sessione/nuova?scheda=${suggerita.id}`} className={s.pulsante}>
            <Play size={18} aria-hidden="true" /> Inizia {suggerita.nome}
          </Link>
        )}
        <div className={a.settimana} aria-label={`Questa settimana: ${fatte} allenamenti fatti`}>
          {settimana.map((g) => (
            <div key={g.data} className={a.giorno} data-fatto={g.fatto} data-programmato={g.programmato} data-oggi={g.oggi} data-futuro={g.futuro}>
              <span>{g.lettera}</span>
              <i aria-hidden="true">{g.fatto ? "✓" : ""}</i>
            </div>
          ))}
        </div>
        <p className={s.sotto} style={{ marginTop: 8 }}>
          {fatte} {fatte === 1 ? "allenamento" : "allenamenti"} su {Math.max(programmate, fatte)} questa settimana
        </p>
      </section>

      <section data-fb-area="allenamenti.overview.metriche" className={s.statistiche} style={{ marginTop: 0 }}>
        <div className={s.statistica} style={{ "--c": "var(--lp-orange)" } as CSSProperties}>
          <span className="flex items-center gap-1.5">
            <Flame size={14} aria-hidden="true" /> Serie
          </span>
          <b>
            {serie} {serie === 1 ? "settimana" : "settimane"}
          </b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-accent)" } as CSSProperties}>
          <span className="flex items-center gap-1.5">
            <Dumbbell size={14} aria-hidden="true" /> Questo mese
          </span>
          <b>
            {mese.sessioni} {mese.sessioni === 1 ? "sessione" : "sessioni"}
          </b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-green)" } as CSSProperties}>
          <span className="flex items-center gap-1.5">
            <Timer size={14} aria-hidden="true" /> Minuti nel mese
          </span>
          <b>{mese.minuti}</b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-amber)" } as CSSProperties}>
          <span>Come ti sei sentito</span>
          <b>{mese.sensazioneMedia === null ? "—" : `${mese.sensazioneMedia}/5`}</b>
        </div>
      </section>

      <SchedePerTipo schede={schede} />
    </div>
  );
}
