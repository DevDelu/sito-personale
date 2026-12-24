import Link from "next/link";
import type { CSSProperties } from "react";
import { Dumbbell, Flame, Play, Timer } from "lucide-react";
import s from "@/components/oggi/giornata.module.css";
import a from "./panoramica.module.css";

type Giorno = { data: string; lettera: string; fatto: boolean; programmato: boolean; oggi: boolean; futuro: boolean };
type Scheda = { id: string; nome: string; descrizione: string | null; numEsercizi: number; ultimoUtilizzo: string | null };

const COLORI = ["#d4546d", "#f2b33d", "#45c99a", "#c27aa0", "#ff9a52", "#8a8a93"];
const dataCorta = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

// Prima pagina degli allenamenti nello stile della home: oggi, la settimana,
// la serie e le schede da avviare (stesse funzioni di prima, solo più chiare).
export function PanoramicaAllenamento({
  settimana,
  serie,
  mese,
  impegno,
  schede,
  suggerita,
}: {
  settimana: Giorno[];
  serie: number;
  mese: { sessioni: number; minuti: number; sensazioneMedia: number | null };
  impegno: { titolo: string; orario: string | null } | null;
  schede: Scheda[];
  suggerita: Scheda | null;
}) {
  const fattaOggi = settimana.find((g) => g.oggi)?.fatto ?? false;
  // Quella proposta qui sopra non si ripete nell'elenco.
  const altre = suggerita && !fattaOggi ? schede.filter((x) => x.id !== suggerita.id) : schede;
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
        {suggerita && !fattaOggi && (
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

      {(altre.length > 0 || schede.length === 0) && (
      <section data-fb-area="allenamenti.overview.schede" className="flex flex-col gap-3">
        <h2 className={s.cardTitolo} style={{ fontSize: 24 }}>
          {altre.length < schede.length ? "Altre schede" : "Le tue schede"}
        </h2>
        {schede.length === 0 ? (
          <div className={s.card}>
            <p className={s.vuoto}>Nessuna scheda configurata. Creane una per iniziare.</p>
            <Link prefetch={false} href="/allenamenti/schede" className={s.pulsante}>
              Vai a Le mie schede
            </Link>
          </div>
        ) : (
          <div className={a.schede}>
            {altre.map((x, i) => (
              <div key={x.id} data-fb-entita={`scheda:${x.id}`} className={`${s.card} ${s.entra} ${a.scheda}`} style={{ "--c": COLORI[i % COLORI.length], animationDelay: `${i * 40}ms` } as CSSProperties}>
                <span className={a.striscia} aria-hidden="true" />
                <b className="block text-[18px]">{x.nome}</b>
                {x.descrizione && <p className={s.sotto}>{x.descrizione}</p>}
                <p className={s.sotto} style={{ marginTop: 4 }}>
                  {x.numEsercizi} {x.numEsercizi === 1 ? "esercizio" : "esercizi"} · {x.ultimoUtilizzo ? `ultima volta ${dataCorta(x.ultimoUtilizzo)}` : "mai usata"}
                </p>
                {x.numEsercizi > 0 ? (
                  <Link prefetch={false} href={`/allenamenti/sessione/nuova?scheda=${x.id}`} className={a.avvia}>
                    <Play size={16} aria-hidden="true" /> Avvia
                  </Link>
                ) : (
                  <p className={s.sotto} style={{ marginTop: 8 }}>
                    Aggiungi almeno un esercizio per avviarla.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
