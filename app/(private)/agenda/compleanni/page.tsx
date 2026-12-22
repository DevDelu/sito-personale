import type { Metadata } from "next";
import { Compleanni } from "@/components/avvisi/Compleanni";
import { PageHeader } from "@/components/ui/PageHeader";
import { ordinaPerVicinanza } from "@/lib/avvisi/compleanni";
import { getCompleanni } from "@/lib/avvisi/queries";
import { oggiItaliaISO } from "@/lib/cron/data-italia";

export const metadata: Metadata = { title: "Compleanni" };

export default async function CompleanniPage() {
  const oggi = oggiItaliaISO();
  const { compleanni, mancaTabella } = await getCompleanni();
  return (
    <div data-fb-area="agenda.compleanni.pagina" className="flex flex-col gap-6">
      <PageHeader title="Compleanni" parent={{ href: "/agenda", label: "Agenda" }} />
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Compleanni</h1>
        <p className="text-sm text-muted">Ti avviso un mese prima, due settimane prima per il regalo e il giorno stesso, alle 9. Si vedono in agenda e su Google Calendar.</p>
      </div>
      {mancaTabella ? (
        <p className="card p-4 text-[15px]">
          Manca la migration 044 su Supabase (supabase/044_avvisi_compleanni.sql): eseguila nell&apos;SQL Editor e ricarica.
        </p>
      ) : (
        <Compleanni oggi={oggi} lista={ordinaPerVicinanza(compleanni, oggi)} />
      )}
    </div>
  );
}
