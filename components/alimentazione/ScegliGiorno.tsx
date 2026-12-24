"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { indirizzoGiorno, nomeGiorno, spostaGiorno } from "@/lib/alimentazione/giornate";
import m from "@/components/spese/mese.module.css";
import a from "./giornata-pasti.module.css";

// Il giorno che si sta guardando: frecce ai lati, calendario toccando il nome.
export function ScegliGiorno({ giorno, oggi }: { giorno: string; oggi: string }) {
  const router = useRouter();
  return (
    <header data-fb-area="alimentazione.overview.giorno" className={m.testa}>
      <nav className={m.mesi} aria-label="Cambia giorno">
        <Link prefetch={false} href={indirizzoGiorno(spostaGiorno(giorno, -1), oggi)} aria-label="Giorno prima">
          <ChevronLeft size={22} aria-hidden="true" />
        </Link>
        <div className={a.giorno}>
          <h2>{nomeGiorno(giorno, oggi)}</h2>
          <CalendarDays size={18} aria-hidden="true" />
          <input
            type="date"
            aria-label="Scegli un giorno"
            value={giorno}
            max={oggi}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // il browser apre il calendario da solo
              }
            }}
            onChange={(e) => {
              if (e.target.value) router.push(indirizzoGiorno(e.target.value, oggi));
            }}
          />
        </div>
        {giorno === oggi ? (
          <span className={m.fermo} aria-hidden="true">
            <ChevronRight size={22} />
          </span>
        ) : (
          <Link prefetch={false} href={indirizzoGiorno(spostaGiorno(giorno, 1), oggi)} aria-label="Giorno dopo">
            <ChevronRight size={22} aria-hidden="true" />
          </Link>
        )}
      </nav>
      {giorno !== oggi && (
        <p className={m.sottotitolo}>
          <Link prefetch={false} href="/alimentazione">
            Torna a oggi
          </Link>
        </p>
      )}
    </header>
  );
}
