import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Droplet, Dumbbell, Footprints, HeartPulse, Moon, Scale, Watch } from "lucide-react";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { Acqua } from "@/components/oggi/Acqua";
import { Garmin } from "@/components/oggi/Garmin";
import { media, oreSonno, type GiornoSalute } from "@/lib/garmin/dati";
import { getSaluteGarmin } from "@/lib/garmin/queries";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getAcquaTraDate } from "@/lib/oggi/queries";
import { getSchede, getSessioniFatte } from "@/lib/allenamento/queries";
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

  const [acquaRes, sessioniRes, schedeRes, pesoRes, garminRes] = await Promise.allSettled([
    getAcquaTraDate(ultimi7[0], oggi),
    getSessioniFatte(),
    getSchede({ includeArchiviate: true }),
    getPesoCorporeoTraDate(piu(oggi, -90), oggi),
    getSaluteGarmin(ultimi7[0], oggi),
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

  const garmin = garminRes.status === "fulfilled" ? garminRes.value : null;
  const perGiorno = new Map((garmin?.giorni ?? []).map((g) => [g.data, g]));
  const sette = ultimi7.map((g) => perGiorno.get(g) ?? null);
  const ultimoCon = (k: keyof GiornoSalute) => sette.findLast((g) => g?.[k] != null) ?? null;
  const passi = perGiorno.get(oggi)?.passi ?? null;
  const obiettivoPassi = ultimoCon("passi_obiettivo")?.passi_obiettivo ?? 10_000;
  const notte = ultimoCon("sonno_min");
  const cuore = ultimoCon("battito_riposo");
  const attesa = !garmin ? "Non disponibile, riprova tra poco." : garmin.garmin ? "Ancora nessun dato dall'orologio." : "Arriva appena colleghi l'orologio, qui sotto.";

  const pesate = pesoRes.status === "fulfilled" ? [...pesoRes.value].sort((a, b) => a.data.localeCompare(b.data)) : null;
  const ultimo = pesate?.at(-1) ?? null;
  const primo = pesate?.[0] ?? null;

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div data-anima className={s.home}>
        <header data-fb-area="oggi.salute.titolo">
          <h1 className={v.titolo}>Corpo e riposo</h1>
          <p className={v.sottotitolo}>Acqua, movimento, sonno e battito in un posto solo.</p>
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

        <section id="peso" data-fb-area="oggi.salute.peso" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Scale size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Peso</h2>
              <p className={s.cardSotto}>Ultimi 3 mesi</p>
            </div>
            <Link prefetch={false} href="/alimentazione#peso" className={s.cardAzione} style={{ color: "var(--lp-violet)" }}>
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

        <section data-fb-area="oggi.salute.garmin" className={s.card} style={{ "--c": "var(--lp-sky)" } as CSSProperties}>
          <Testa icona={<Watch size={22} aria-hidden="true" />} titolo="Orologio Garmin" sotto="Passi, sonno e battito, in sola lettura" />
          {!garmin ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : garmin.mancaTabella ? (
            <p className={s.vuoto}>Manca la migration 048 su Supabase (supabase/048_salute_ricorrenti.sql).</p>
          ) : (
            <Garmin garmin={garmin.garmin} />
          )}
        </section>
      </div>
    </div>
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
