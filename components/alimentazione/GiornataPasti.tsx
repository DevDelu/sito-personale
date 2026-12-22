"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { AudioLines, Plus } from "lucide-react";
import { apriAssistente } from "@/lib/assistente/bus";
import { oraItalia } from "@/lib/oggi/giornata";
import type { Pasto } from "@/lib/alimentazione/types";
import s from "@/components/oggi/giornata.module.css";
import a from "./giornata-pasti.module.css";

const MOMENTI = [
  { chiave: "colazione", etichetta: "Colazione", emoji: "☕", colore: "#f2b33d" },
  { chiave: "spuntino-mattina", etichetta: "Spuntino", emoji: "🍎", colore: "#45c99a" },
  { chiave: "pranzo", etichetta: "Pranzo", emoji: "🍝", colore: "#d4546d" },
  { chiave: "spuntino-pomeriggio", etichetta: "Merenda", emoji: "🍌", colore: "#ff9a52" },
  { chiave: "cena", etichetta: "Cena", emoji: "🍽️", colore: "#c27aa0" },
] as const;

function momentoDi(p: Pasto): (typeof MOMENTI)[number]["chiave"] {
  if (p.tipo_pasto !== "spuntino") return p.tipo_pasto as "colazione" | "pranzo" | "cena";
  return oraItalia(new Date(p.created_at)) < 14 ? "spuntino-mattina" : "spuntino-pomeriggio";
}

// Giornata dei pasti in stile home: anello delle kcal, macro, invito a dire il
// pasto a voce e i cinque momenti della giornata.
export function GiornataPasti({
  pasti,
  targetKcal,
  macro,
}: {
  pasti: Pasto[];
  targetKcal: number | null;
  macro: { proteine: number; carboidrati: number; grassi: number; target: { proteine: number; carboidrati: number; grassi: number } | null };
}) {
  const pathname = usePathname();
  const kcal = Math.round(pasti.reduce((t, p) => t + Number(p.kcal), 0));
  const quota = targetKcal ? Math.min(1, kcal / targetKcal) : 0;
  const restano = targetKcal ? targetKcal - kcal : null;
  const R = 70;
  const C = 2 * Math.PI * R;

  return (
    <div className={s.home}>
      <section data-fb-area="alimentazione.overview.giornata" className={`${s.card} ${s.entra}`}>
        <div className={a.testa}>
          <div className={a.anello}>
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r={R} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="14" />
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
              <span className={s.sotto}>{targetKcal ? `di ${targetKcal.toLocaleString("it-IT")} kcal` : "kcal oggi"}</span>
            </div>
          </div>
          <div className={a.lato}>
            <h2 className={s.cardTitolo}>Oggi hai mangiato</h2>
            <p className={s.cardSotto}>
              {restano === null
                ? "Completa il profilo per l'obiettivo."
                : restano >= 0
                  ? `Ti restano ${restano.toLocaleString("it-IT")} kcal`
                  : `${(-restano).toLocaleString("it-IT")} kcal sopra l'obiettivo`}
            </p>
            <div className={a.macro}>
              {(
                [
                  ["Proteine", macro.proteine, macro.target?.proteine, "#45c99a"],
                  ["Carboidrati", macro.carboidrati, macro.target?.carboidrati, "#f2b33d"],
                  ["Grassi", macro.grassi, macro.target?.grassi, "#d4546d"],
                ] as const
              ).map(([nome, g, t, c]) => (
                <div key={nome}>
                  <span>
                    {nome} <b>{Math.round(g)} g</b>
                  </span>
                  <span className={s.barra} style={{ "--c": c, marginTop: 4, display: "block" } as CSSProperties}>
                    <i style={{ width: `${t ? Math.max(3, Math.min(100, (g / t) * 100)) : 3}%` }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <button type="button" className={a.voce} onClick={() => apriAssistente({ pagina: pathname })}>
          <AudioLines size={20} aria-hidden="true" />
          <span>
            <b>Dimmi cosa hai mangiato</b>
            <small>Es. «a pranzo pasta al pomodoro e un&apos;insalata»</small>
          </span>
        </button>
      </section>

      <section data-fb-area="alimentazione.overview.pasti-oggi" className={a.momenti}>
        {MOMENTI.map((m, i) => {
          const qui = pasti.filter((p) => momentoDi(p) === m.chiave);
          const k = Math.round(qui.reduce((t, p) => t + Number(p.kcal), 0));
          return (
            <div key={m.chiave} className={`${s.card} ${s.entra} ${a.momento}`} style={{ "--c": m.colore, animationDelay: `${60 + i * 40}ms` } as CSSProperties}>
              <div className={a.momentoTesta}>
                <span className={a.emoji} aria-hidden="true">
                  {m.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[17px]">{m.etichetta}</b>
                  <span className={s.sotto}>{qui.length ? `${k} kcal` : "da registrare"}</span>
                </span>
                <Link
                  prefetch={false}
                  href={`/alimentazione/aggiungi?tipo=${m.chiave.startsWith("spuntino") ? "spuntino" : m.chiave}`}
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
                      <span className="truncate">{p.alimento_nome}</span>
                      <span className={s.sotto}>
                        {Math.round(Number(p.quantita_g))} g · {Math.round(Number(p.kcal))} kcal
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
