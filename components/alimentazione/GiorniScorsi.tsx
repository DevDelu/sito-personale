import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { indirizzoGiorno, nomeGiorno, type GiornataPassata } from "@/lib/alimentazione/giornate";
import s from "@/components/oggi/giornata.module.css";
import a from "./giornata-pasti.module.css";

// Cosa hai mangiato nei giorni prima di quello aperto: toccandone uno si apre.
export function GiorniScorsi({ giornate, oggi }: { giornate: GiornataPassata[]; oggi: string }) {
  return (
    <section data-fb-area="alimentazione.overview.giorni-scorsi" className={`${s.card} ${s.entra}`}>
      <div className="flex items-start gap-3">
        <h2 className={s.cardTitolo}>Giorni prima</h2>
        {/* L'elenco completo, con i filtri: prima era il pulsante Gestione in alto. */}
        <Link prefetch={false} href="/alimentazione/gestione" className={`${s.cardAzione} inline-flex min-h-11 items-center text-accent`}>
          Vedi tutti
        </Link>
      </div>
      {giornate.length === 0 ? (
        <p className={s.cardSotto}>Nessun pasto registrato nei 30 giorni prima.</p>
      ) : (
        <ul className={a.scorsi}>
          {giornate.map((g) => (
            <li key={g.data}>
              <Link prefetch={false} href={indirizzoGiorno(g.data, oggi)}>
                <span className="min-w-0 flex-1">
                  <b>{nomeGiorno(g.data, oggi)}</b>
                  <span className={a.elencoCibi}>{g.alimenti.join(", ")}</span>
                </span>
                <span className={`${s.sotto} shrink-0`}>{Math.round(g.kcal).toLocaleString("it-IT")} kcal</span>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 opacity-50" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
