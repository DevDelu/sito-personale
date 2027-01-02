"use client";

import { useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import s from "@/components/oggi/giornata.module.css";
import type { TipoScheda } from "@/lib/allenamento/types";
import { Figura } from "./Figura";
import a from "./panoramica.module.css";

export type SchedaDaAvviare = {
  id: string;
  nome: string;
  descrizione: string | null;
  tipo: TipoScheda;
  numEsercizi: number;
  created_at: string;
  minuti: number;
  ultimoUtilizzo: string | null;
};

const TIPI: { tipo: TipoScheda; nome: string; quando: string; figura: string }[] = [
  { tipo: "allenamento", nome: "Allenamento", quando: "Quando hai tempo", figura: "Corda" },
  { tipo: "mobilita", nome: "Mobilità", quando: "Mattina o sera", figura: "Squat cosacchi" },
  { tipo: "viso", nome: "Viso", quando: "Mandibola e collo", figura: "Masseteri, stringi e molla" },
  { tipo: "meditazione", nome: "Meditazione", quando: "Per staccare", figura: "Segui il respiro" },
];
// Nelle schede di allenamento la figura cambia, per riconoscerle a colpo d'occhio.
const figuraScheda = (x: SchedaDaAvviare, diBase: string) => (/addome/i.test(x.nome) ? "Plank" : /full body/i.test(x.nome) ? "Trazioni" : diBase);
const dataCorta = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

// Le schede divise per momento: l'allenamento lungo, la mobilità, il viso, la meditazione.
export function SchedePerTipo({ schede }: { schede: SchedaDaAvviare[] }) {
  const [scelto, setScelto] = useState<TipoScheda>("allenamento");
  // Le più nuove prima; a pari data la più completa.
  const diTipo = (t: TipoScheda) =>
    schede
      .filter((x) => (x.tipo ?? "allenamento") === t)
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || (t === "allenamento" ? b.numEsercizi - a.numEsercizi : a.nome.localeCompare(b.nome)));
  const attuale = TIPI.find((t) => t.tipo === scelto)!;
  return (
    <section data-fb-area="allenamenti.overview.schede" data-tipo={scelto} className="flex flex-col gap-3">
      <div role="group" aria-label="Tipo di scheda" className={a.tipi}>
        {TIPI.map((t) => (
          <button key={t.tipo} type="button" aria-pressed={t.tipo === scelto} onClick={() => setScelto(t.tipo)}>
            {t.nome}
            <span>{t.quando}</span>
          </button>
        ))}
      </div>
      {diTipo(scelto).length === 0 ? (
        <div className={s.card}>
          <p className={s.vuoto}>Nessuna scheda qui. Le schede si creano da Altro, Le mie schede.</p>
        </div>
      ) : (
        <div className={a.schede}>
          {diTipo(scelto).map((x) => (
            <div key={x.id} data-fb-entita={`scheda:${x.id}`} className={`${s.card} ${a.scheda}`}>
              <Figura nome={figuraScheda(x, attuale.figura)} />
              <div>
                <b className="block text-[18px] leading-tight">{x.nome}</b>
                <p className={s.sotto}>
                  Circa {x.minuti} minuti · {x.ultimoUtilizzo ? `ultima volta ${dataCorta(x.ultimoUtilizzo)}` : "mai usata"}
                </p>
                {x.numEsercizi > 0 ? (
                  <Link prefetch={false} href={`/allenamenti/sessione/nuova?scheda=${x.id}`} className={a.avvia}>
                    <Play size={16} aria-hidden="true" /> Apri
                  </Link>
                ) : (
                  <p className={s.sotto}>Aggiungi almeno un esercizio per avviarla.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
