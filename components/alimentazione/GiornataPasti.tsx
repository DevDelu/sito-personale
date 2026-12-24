"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { AudioLines, ChevronRight, Plus } from "lucide-react";
import { apriAssistente } from "@/lib/assistente/bus";
import { oraItalia } from "@/lib/oggi/giornata";
import { quoteMacro } from "@/lib/alimentazione/giornate";
import { MOMENTI, momentoDi } from "@/lib/alimentazione/momenti";
import type { Alimento, Pasto } from "@/lib/alimentazione/types";
import { ModificaPasto } from "./ModificaPasto";
import s from "@/components/oggi/giornata.module.css";
import a from "./giornata-pasti.module.css";

const oraDi = (iso: string) => oraItalia(new Date(iso));

// Giornata dei pasti in stile home: anello delle kcal, macro, invito a dire il
// pasto a voce e i cinque momenti della giornata.
export function GiornataPasti({
  pasti,
  alimenti,
  targetKcal,
  macro,
  giorno,
  oggi,
}: {
  pasti: Pasto[];
  alimenti: Alimento[];
  targetKcal: number | null;
  macro: { proteine: number; carboidrati: number; grassi: number; target: { proteine: number; carboidrati: number; grassi: number } | null };
  giorno: string;
  oggi: string;
}) {
  const pathname = usePathname();
  const [inModifica, setInModifica] = useState<Pasto | null>(null);
  const kcal = Math.round(pasti.reduce((t, p) => t + Number(p.kcal), 0));
  const quota = targetKcal ? Math.min(1, kcal / targetKcal) : 0;
  const restano = targetKcal ? targetKcal - kcal : null;
  const eOggi = giorno === oggi;
  const quote = quoteMacro({ proteine_g: macro.proteine, carboidrati_g: macro.carboidrati, grassi_g: macro.grassi });
  const R = 70;
  const C = 2 * Math.PI * R;

  return (
    <div className={s.home}>
      <section data-fb-area="alimentazione.overview.giornata" className={`${s.card} ${s.entra}`}>
        <div className={a.testa}>
          <div className={a.anello}>
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r={R} fill="none" stroke="var(--lp-card2)" strokeWidth="14" />
              <circle
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke="url(#kcal-grad)"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${C * quota} ${C}`}
                transform="rotate(-90 80 80)"
                className={a.arco}
              />
              <defs>
                <linearGradient id="kcal-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f2b33d" />
                  <stop offset="1" stopColor="#d4546d" />
                </linearGradient>
              </defs>
            </svg>
            <div className={a.centro}>
              <span className={s.valore} style={{ marginTop: 0, fontSize: 34 }}>
                {kcal.toLocaleString("it-IT")}
              </span>
              <span className={s.sotto}>{targetKcal ? `di ${targetKcal.toLocaleString("it-IT")} kcal` : "kcal"}</span>
            </div>
          </div>
          <div className={a.lato}>
            <h2 className={s.cardTitolo}>{eOggi ? "Oggi hai mangiato" : "Hai mangiato"}</h2>
            <p className={s.cardSotto}>
              {restano === null
                ? pasti.length
                  ? "Barre: da dove arrivano le calorie"
                  : "Nessun pasto registrato"
                : restano >= 0
                  ? `${eOggi ? "Ti restano" : "Sotto l'obiettivo di"} ${restano.toLocaleString("it-IT")} kcal`
                  : `${(-restano).toLocaleString("it-IT")} kcal sopra l'obiettivo`}
            </p>
            <div className={a.macro}>
              {(
                [
                  ["Proteine", macro.proteine, macro.target?.proteine, quote.proteine, "#1f9d74"],
                  ["Carboidrati", macro.carboidrati, macro.target?.carboidrati, quote.carboidrati, "#d08a00"],
                  ["Grassi", macro.grassi, macro.target?.grassi, quote.grassi, "#c2405c"],
                ] as const
              ).map(([nome, g, t, q, c]) => (
                <div key={nome}>
                  <span>
                    {nome} <b>{Math.round(g)} g</b>
                  </span>
                  <span className={s.barra} style={{ "--c": c, marginTop: 4, display: "block" } as CSSProperties}>
                    <i style={{ width: `${Math.max(3, Math.min(100, (t ? g / t : q) * 100))}%` }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Solo desktop: su telefono c'è già il pulsante Parla. */}
        {eOggi && (
        <button type="button" className={a.voce} onClick={() => apriAssistente({ pagina: pathname })}>
          <AudioLines size={20} aria-hidden="true" />
          <span>
            <b>Dimmi cosa hai mangiato</b>
            <small>Es. «a pranzo pasta al pomodoro e un&apos;insalata»</small>
          </span>
        </button>
        )}
      </section>

      <section data-fb-area="alimentazione.overview.pasti-oggi" className={a.momenti}>
        {MOMENTI.map((m, i) => {
          const qui = pasti.filter((p) => momentoDi(p, oraDi) === m.chiave);
          const k = Math.round(qui.reduce((t, p) => t + Number(p.kcal), 0));
          return (
            <div key={m.chiave} className={`${s.card} ${s.entra} ${a.momento}`} style={{ "--c": m.colore, animationDelay: `${60 + i * 40}ms` } as CSSProperties}>
              <div className={a.momentoTesta}>
                <span className={a.emoji} aria-hidden="true">
                  {m.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[17px]">{m.etichetta}</b>
                  <span className={s.sotto}>{qui.length ? `${k} kcal` : eOggi ? "da registrare" : "niente registrato"}</span>
                </span>
                <Link
                  prefetch={false}
                  href={`/alimentazione/aggiungi?tipo=${m.chiave}${eOggi ? "" : `&giorno=${giorno}`}`}
                  className={a.piu}
                  aria-label={`Aggiungi a ${m.etichetta}`}
                >
                  <Plus size={18} aria-hidden="true" />
                </Link>
              </div>
              {qui.length > 0 && (
                <ul className={a.voci}>
                  {qui.map((p) => (
                    <li key={p.id} data-fb-entita={`pasto:${p.id}`}>
                      <button type="button" onClick={() => setInModifica(p)} aria-label={`Modifica ${p.alimento_nome}`}>
                        <span className="min-w-0 flex-1 truncate">{p.alimento_nome}</span>
                        <span className={`${s.sotto} shrink-0`}>
                          {Math.round(Number(p.quantita_g))} g · {Math.round(Number(p.kcal))} kcal
                        </span>
                        <ChevronRight size={16} aria-hidden="true" className="shrink-0 opacity-50" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </section>
      {inModifica && <ModificaPasto key={inModifica.id} pasto={inModifica} alimenti={alimenti} onChiudi={() => setInModifica(null)} />}
    </div>
  );
}
