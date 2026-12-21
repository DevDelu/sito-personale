import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Droplet, Dumbbell, Scale } from "lucide-react";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { Acqua } from "@/components/oggi/Acqua";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getAcquaTraDate } from "@/lib/oggi/queries";
import { getSchede, getSessioni } from "@/lib/allenamento/queries";
import { getPesoCorporeoTraDate } from "@/lib/alimentazione/queries";
import { OBIETTIVO_ACQUA_ML } from "@/lib/oggi/vita";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Salute" };

const piu = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const LETTERE = ["L", "M", "M", "G", "V", "S", "D"];
const COLORI = ["var(--lp-orange)", "var(--lp-sky)", "var(--lp-green)", "var(--lp-violet)", "var(--lp-red)", "var(--lp-blue)"];

export default async function SalutePage() {
  const oggi = oggiItaliaISO();
  const lunedi = piu(oggi, -((new Date(`${oggi}T12:00:00Z`).getUTCDay() + 6) % 7));
  const settimana = Array.from({ length: 7 }, (_, i) => piu(lunedi, i));
  const ultimi7 = Array.from({ length: 7 }, (_, i) => piu(oggi, i - 6));

  const [acquaRes, sessioniRes, schedeRes, pesoRes] = await Promise.allSettled([
    getAcquaTraDate(ultimi7[0], oggi),
    getSessioni(),
    getSchede({ includeArchiviate: true }),
    getPesoCorporeoTraDate(piu(oggi, -90), oggi),
  ]);

  const acqua = acquaRes.status === "fulfilled" ? acquaRes.value : null;
  const mlPer = new Map((acqua?.giorni ?? []).map((g) => [g.data, g.ml]));

  const nomi = new Map(schedeRes.status === "fulfilled" ? schedeRes.value.map((x) => [x.id, x.nome]) : []);
  const sessioni = sessioniRes.status === "fulfilled" ? sessioniRes.value.filter((x) => x.data >= lunedi && x.data <= settimana[6]) : null;
  const righe = new Map<string, Set<string>>();
  for (const x of sessioni ?? []) {
    const nome = (x.scheda_id && nomi.get(x.scheda_id)) || "Allenamento";
    if (!righe.has(nome)) righe.set(nome, new Set());
    righe.get(nome)!.add(x.data);
  }

  const pesate = pesoRes.status === "fulfilled" ? [...pesoRes.value].sort((a, b) => a.data.localeCompare(b.data)) : null;
  const ultimo = pesate?.at(-1) ?? null;
  const primo = pesate?.[0] ?? null;

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div className={s.home}>
        <header data-fb-area="oggi.salute.titolo">
          <h1 className={v.titolo}>Corpo e riposo</h1>
          <p className={v.sottotitolo}>Bevi, allenati, pesati. Tre gesti semplici.</p>
        </header>

        <section data-fb-area="oggi.salute.acqua" className={s.card} style={{ "--c": "var(--lp-sky)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Droplet size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Bevi</h2>
              <p className={s.cardSotto}>Tocca la bottiglia: un bicchiere da 250 ml.</p>
            </div>
          </div>
          {acqua === null ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : acqua.mancaTabella ? (
            <p className={s.vuoto}>Manca la migration 042 su Supabase (supabase/042_vita.sql).</p>
          ) : (
            <>
              <Acqua oggi={oggi} mlIniziali={mlPer.get(oggi) ?? 0} />
              <div className={v.barre} aria-label="Acqua degli ultimi 7 giorni">
                {ultimi7.map((g) => {
                  const ml = mlPer.get(g) ?? 0;
                  return (
                    <div key={g} style={{ "--c": ml >= OBIETTIVO_ACQUA_ML ? "var(--lp-sky)" : "color-mix(in srgb, var(--lp-sky) 45%, transparent)" } as CSSProperties}>
                      <i style={{ height: `${Math.min(100, (ml / OBIETTIVO_ACQUA_ML) * 100)}%` }} />
                      {LETTERE[(new Date(`${g}T12:00:00Z`).getUTCDay() + 6) % 7]}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        <section data-fb-area="oggi.salute.allenamento" className={s.card} style={{ "--c": "var(--lp-orange)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Dumbbell size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Settimana di allenamento</h2>
              <p className={s.cardSotto}>
                {sessioni === null
                  ? "Non disponibile."
                  : sessioni.length
                    ? [...righe].map(([n, d]) => `${n} ${d.size} ${d.size === 1 ? "volta" : "volte"}`).join(", ")
                    : "Nessuna sessione questa settimana."}
              </p>
            </div>
            <Link prefetch={false} href="/allenamenti" className={s.cardAzione} style={{ color: "var(--lp-orange)" }}>
              Apri
            </Link>
          </div>
          {righe.size > 0 && (
            <div className={v.settimana}>
              <span />
              {LETTERE.map((l, i) => (
                <b key={i}>{l}</b>
              ))}
              {[...righe].map(([nome, giorni], r) => (
                <div key={nome} className="contents">
                  <span className="nome">{nome}</span>
                  {settimana.map((g) => (
                    <i key={g} style={giorni.has(g) ? { background: COLORI[r % COLORI.length] } : undefined} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        <section data-fb-area="oggi.salute.peso" className={s.card} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Scale size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Peso</h2>
              <p className={s.cardSotto}>Ultimi 3 mesi</p>
            </div>
            <Link prefetch={false} href="/alimentazione" className={s.cardAzione} style={{ color: "var(--lp-violet)" }}>
              Pesati
            </Link>
          </div>
          {pesate === null ? (
            <p className={s.vuoto}>Non disponibile.</p>
          ) : !ultimo ? (
            <p className={s.vuoto}>Nessuna pesata negli ultimi 3 mesi.</p>
          ) : (
            <>
              <div className={s.valore} style={{ fontSize: 40 }}>
                {ultimo.peso_kg.toLocaleString("it-IT", { maximumFractionDigits: 1 })} <small>kg</small>
              </div>
              {primo && primo !== ultimo && (
                <p className={s.sotto}>
                  {ultimo.peso_kg - primo.peso_kg >= 0 ? "+" : "−"}
                  {Math.abs(ultimo.peso_kg - primo.peso_kg).toLocaleString("it-IT", { maximumFractionDigits: 1 })} kg dal{" "}
                  {new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${primo.data}T00:00:00Z`))}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
