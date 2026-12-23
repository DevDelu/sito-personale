import type { Metadata } from "next";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { Diario } from "@/components/oggi/Diario";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { dateConUscite, getDiario } from "@/lib/oggi/queries";
import { giorniSenzaSpese, serie, serieMassima } from "@/lib/oggi/vita";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Diario" };

export default async function DiarioPage({ searchParams }: { searchParams: Promise<{ giorno?: string; scrivi?: string }> }) {
  const { giorno, scrivi } = await searchParams;
  const oggi = oggiItaliaISO();
  const anno = Number(oggi.slice(0, 4));
  const scelto = giorno && /^\d{4}-\d{2}-\d{2}$/.test(giorno) && giorno <= oggi && giorno.startsWith(String(anno)) ? giorno : oggi;
  const [diario, uscite] = await Promise.all([
    getDiario(`${anno - 1}-01-01`, oggi),
    dateConUscite(`${oggi.slice(0, 8)}01`, oggi).catch(() => null),
  ]);
  const date = diario.voci.map((x) => x.data);

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div className={s.home}>
        <header data-fb-area="oggi.diario.titolo">
          <h1 className={v.titolo}>{anno} in pixel</h1>
          <p className={v.sottotitolo}>Un quadrato al giorno, colorato dall&apos;umore. Tocca un giorno per rivederlo o cambiarlo.</p>
        </header>
        {diario.mancaTabella ? (
          <p className={s.card}>Manca la migration 042 su Supabase (supabase/042_vita.sql): eseguila e ricarica.</p>
        ) : (
          <Diario
            key={scelto}
            anno={anno}
            oggi={oggi}
            voci={diario.voci.filter((x) => x.data.startsWith(String(anno)))}
            sceltoIniziale={scelto}
            scrivi={scrivi === "1"}
            statistiche={{
              serie: serie(date, oggi),
              serieMassima: serieMassima(date),
              senzaSpese: uscite ? giorniSenzaSpese(uscite, oggi) : null,
            }}
          />
        )}
      </div>
    </div>
  );
}
