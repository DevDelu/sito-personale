import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { ComandiTesta } from "@/components/shell/ComandiTesta";
import { GestioneRicorrenti } from "@/components/spese/GestioneRicorrenti";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getCorrezioniRicorrenti, getSpesePerRicorrenti } from "@/lib/spese/queries";
import { elencoRicorrenti } from "@/lib/spese/ricorrenti";

export const metadata: Metadata = { title: "Spese · Ricorrenti" };

export default async function RicorrentiPage({ searchParams }: { searchParams: Promise<{ apri?: string }> }) {
  const { apri } = await searchParams;
  const oggi = oggiItaliaISO();
  const [spese, { correzioni, mancaTabella }] = await Promise.all([getSpesePerRicorrenti(oggi), getCorrezioniRicorrenti()]);
  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <PageHeader title="Ricorrenti" parent={{ href: "/spese", label: "Spese" }} action={<ComandiTesta />} />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Spese ricorrenti</h1>
      <div data-fb-area="spese.ricorrenti.elenco" className="contents">
        <GestioneRicorrenti {...elencoRicorrenti(spese, correzioni, oggi)} modificabili={!mancaTabella} oggi={oggi} apri={apri ?? null} />
      </div>
    </div>
  );
}
