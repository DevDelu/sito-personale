import type { Metadata } from "next";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { Obiettivi } from "@/components/oggi/Obiettivi";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getObiettivi } from "@/lib/oggi/queries";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Obiettivi" };

export default async function ObiettiviPage() {
  const { obiettivi, mancaTabella } = await getObiettivi();
  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div className={s.home}>
        <header data-fb-area="oggi.obiettivi.titolo">
          <h1 className={v.titolo}>Scala i tuoi obiettivi</h1>
          <p className={v.sottotitolo}>Ogni traguardo è una bandierina sulla montagna. Spunta una tappa e guarda l&apos;omino salire.</p>
        </header>
        {mancaTabella ? (
          <p className={s.card}>Manca la migration 042 su Supabase (supabase/042_vita.sql): eseguila e ricarica.</p>
        ) : (
          <Obiettivi obiettivi={obiettivi} oggi={oggiItaliaISO()} />
        )}
      </div>
    </div>
  );
}
