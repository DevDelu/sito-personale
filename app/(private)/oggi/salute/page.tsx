import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Dumbbell, Droplet, Footprints, HeartPulse, Moon, Pill } from "lucide-react";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { Acqua } from "@/components/oggi/Acqua";
import { Creatina } from "@/components/oggi/Creatina";
import { Integratori } from "@/components/oggi/Integratori";
import { AggiornaGarmin } from "@/components/oggi/AggiornaGarmin";
import { media, oreSonno, type GiornoSalute } from "@/lib/garmin/dati";
import { getSaluteGarmin } from "@/lib/garmin/queries";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getAcquaTraDate, getCreatinaTraDate, getIntegratoriTraDate } from "@/lib/oggi/queries";
import { DOSE_CREATINA_G, giorniConCreatina, OBIETTIVO_ACQUA_ML, presiIl } from "@/lib/oggi/vita";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Salute" };

const piu = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const LETTERE = ["L", "M", "M", "G", "V", "S", "D"];

export default async function SalutePage() {
  const oggi = oggiItaliaISO();
  const ultimi7 = Array.from({ length: 7 }, (_, i) => piu(oggi, i - 6));

  const [acquaRes, creatinaRes, integratoriRes, garminRes] = await Promise.allSettled([
    getAcquaTraDate(ultimi7[0], oggi),
    getCreatinaTraDate(ultimi7[0], oggi),
    getIntegratoriTraDate(ultimi7[0], oggi),
    getSaluteGarmin(ultimi7[0], oggi),
  ]);

  const acqua = acquaRes.status === "fulfilled" ? acquaRes.value : null;
  const mlPer = new Map((acqua?.giorni ?? []).map((g) => [g.data, g.ml]));

  const creatina = creatinaRes.status === "fulfilled" ? creatinaRes.value : null;
  const grammiPer = new Map((creatina?.giorni ?? []).map((g) => [g.data, g.grammi]));

  const integratori = integratoriRes.status === "fulfilled" ? integratoriRes.value : null;

  const garmin = garminRes.status === "fulfilled" ? garminRes.value : null;
  const perGiorno = new Map((garmin?.giorni ?? []).map((g) => [g.data, g]));
  const sette = ultimi7.map((g) => perGiorno.get(g) ?? null);
  const ultimoCon = (k: keyof GiornoSalute) => sette.findLast((g) => g?.[k] != null) ?? null;
  const passi = perGiorno.get(oggi)?.passi ?? null;
  const obiettivoPassi = ultimoCon("passi_obiettivo")?.passi_obiettivo ?? 10_000;
  const notte = ultimoCon("sonno_min");
  const cuore = ultimoCon("battito_riposo");
  const attesa: ReactNode = !garmin ? (
    "Non disponibile, riprova tra poco."
  ) : garmin.garmin ? (
    "Ancora nessun dato dall'orologio."
  ) : (
    <>
      Arriva appena colleghi l&apos;orologio in <LinkCollegamenti />.
    </>
  );

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div data-anima className={s.home}>
        <header data-fb-area="oggi.salute.titolo">
          <h1 className={v.titolo}>Corpo e riposo</h1>
          <p className={v.sottotitolo}>Acqua, creatina, integratori, passi, sonno e battito in un posto solo.</p>
          {garmin?.garmin?.stato === "scaduto" && (
            <p role="status" className={v.sottotitolo}>
              La chiave di Garmin non vale più, i dati sono fermi: rinnovala in <LinkCollegamenti />.
            </p>
          )}
          {garmin?.garmin?.stato === "connesso" && <AggiornaGarmin ultimo={garmin.garmin.ultimo_sync} />}
        </header>

        <section data-fb-area="oggi.salute.acqua" className={s.card} style={{ "--c": "var(--lp-sky)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Droplet size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Bevi</h2>
              <p className={s.cardSotto}>Tocca il bicchiere: ogni tocco sono 250 ml.</p>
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

        <section data-fb-area="oggi.salute.creatina" className={s.card} style={{ "--c": "var(--lp-accent)" } as CSSProperties}>
          <Testa icona={<Dumbbell size={22} aria-hidden="true" />} titolo="Creatina" sotto={`${DOSE_CREATINA_G} grammi al giorno, anche quando non ti alleni.`} />
          {creatina === null ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : creatina.mancaTabella ? (
            <p className={s.vuoto}>Manca la migration 051 su Supabase (supabase/051_creatina.sql).</p>
          ) : (
            <>
              <Creatina oggi={oggi} grammiIniziali={grammiPer.get(oggi) ?? 0} giorniPresi={giorniConCreatina(ultimi7, creatina.giorni)} />
              <Barre etichetta="Creatina degli ultimi 7 giorni" giorni={ultimi7} valori={ultimi7.map((g) => grammiPer.get(g) ?? null)} massimo={DOSE_CREATINA_G} colore="var(--lp-accent)" />
            </>
          )}
        </section>

        <section data-fb-area="oggi.salute.integratori" className={s.card} style={{ "--c": "var(--lp-accent)" } as CSSProperties}>
          <Testa icona={<Pill size={22} aria-hidden="true" />} titolo="Integratori" sotto="Un tocco quando lo prendi, un altro per annullare." />
          {integratori === null ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : integratori.mancaTabella ? (
            <p className={s.vuoto}>Manca la migration 053 su Supabase (supabase/053_integratori.sql).</p>
          ) : (
            <Integratori
              oggi={oggi}
              settimana={ultimi7.map((g) => ({ lettera: LETTERE[(new Date(`${g}T12:00:00Z`).getUTCDay() + 6) % 7], presi: presiIl(g, integratori.giorni) }))}
            />
          )}
        </section>

        <section id="passi" data-fb-area="oggi.salute.passi" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-green)" } as CSSProperties}>
          <Testa icona={<Footprints size={22} className={v.cammina} aria-hidden="true" />} titolo="Passi" sotto={`Obiettivo ${obiettivoPassi.toLocaleString("it-IT")}`} />
          {ultimoCon("passi") === null ? (
            <p className={s.vuoto}>{attesa}</p>
          ) : (
            <>
              <div className={s.valore} style={{ fontSize: 40 }}>
                {passi === null ? "—" : passi.toLocaleString("it-IT")} <small>oggi</small>
              </div>
              <p className={s.sotto}>Media degli ultimi 7 giorni: {media(sette.map((g) => g?.passi ?? null))?.toLocaleString("it-IT")}</p>
              <Barre etichetta="Passi degli ultimi 7 giorni" giorni={ultimi7} valori={sette.map((g) => g?.passi ?? null)} massimo={obiettivoPassi} colore="var(--lp-green)" />
            </>
          )}
        </section>

        <section id="sonno" data-fb-area="oggi.salute.sonno" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
          <Testa icona={<Moon size={22} className={v.culla} aria-hidden="true" />} titolo="Sonno" sotto={notte ? (notte.data === oggi ? "Stanotte" : `Notte del ${dataBreve(notte.data)}`) : "Ore dormite ogni notte"} />
          {notte?.sonno_min == null ? (
            <p className={s.vuoto}>{attesa}</p>
          ) : (
            <>
              <div className={s.valore} style={{ fontSize: 40 }}>
                {oreSonno(notte.sonno_min)}
              </div>
              <p className={s.sotto}>
                {[
                  notte.sonno_profondo_min !== null && `profondo ${oreSonno(notte.sonno_profondo_min)}`,
                  notte.sonno_rem_min !== null && `REM ${oreSonno(notte.sonno_rem_min)}`,
                  `media ${oreSonno(media(sette.map((g) => g?.sonno_min ?? null)) ?? 0)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <Barre etichetta="Ore di sonno degli ultimi 7 giorni" giorni={ultimi7} valori={sette.map((g) => g?.sonno_min ?? null)} massimo={480} colore="var(--lp-violet)" />
            </>
          )}
        </section>

        <section id="battito" data-fb-area="oggi.salute.battito" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-red)" } as CSSProperties}>
          <Testa icona={<HeartPulse size={22} className={v.batte} aria-hidden="true" />} titolo="Battito" sotto={cuore && cuore.data !== oggi ? `A riposo, ${dataBreve(cuore.data)}` : "A riposo"} />
          {cuore?.battito_riposo == null ? (
            <p className={s.vuoto}>{attesa}</p>
          ) : (
            <>
              <div className={s.valore} style={{ fontSize: 40 }}>
                {cuore.battito_riposo} <small>bpm</small>
              </div>
              <p className={s.sotto}>
                {cuore.battito_min !== null && cuore.battito_max !== null ? `Tra ${cuore.battito_min} e ${cuore.battito_max} nella giornata · ` : ""}
                media a riposo {media(sette.map((g) => g?.battito_riposo ?? null))}
              </p>
              <Barre etichetta="Battito a riposo degli ultimi 7 giorni" giorni={ultimi7} valori={sette.map((g) => g?.battito_riposo ?? null)} massimo={100} colore="var(--lp-red)" />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function LinkCollegamenti() {
  return (
    <Link prefetch={false} href="/altro/collegamenti#garmin" className="font-semibold underline">
      Chiavi e collegamenti
    </Link>
  );
}

const dataBreve = (iso: string) => new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

function Testa({ icona, titolo, sotto }: { icona: ReactNode; titolo: string; sotto: string }) {
  return (
    <div className={s.cardTesta}>
      <span className={s.icona}>{icona}</span>
      <div>
        <h2 className={s.cardTitolo}>{titolo}</h2>
        <p className={s.cardSotto}>{sotto}</p>
      </div>
    </div>
  );
}

function Barre({ etichetta, giorni, valori, massimo, colore }: { etichetta: string; giorni: string[]; valori: (number | null)[]; massimo: number; colore: string }) {
  const tetto = Math.max(massimo, ...valori.map((x) => x ?? 0));
  return (
    <div className={v.barre} role="img" aria-label={etichetta}>
      {giorni.map((g, i) => (
        <div key={g} style={{ "--c": (valori[i] ?? 0) >= massimo ? colore : `color-mix(in srgb, ${colore} 45%, transparent)` } as CSSProperties}>
          <i style={{ height: `${((valori[i] ?? 0) / tetto) * 100}%` }} />
          {LETTERE[(new Date(`${g}T12:00:00Z`).getUTCDay() + 6) % 7]}
        </div>
      ))}
    </div>
  );
}
