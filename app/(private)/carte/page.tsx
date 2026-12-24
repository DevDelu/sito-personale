import type { Metadata } from "next";
import { getCollectionOverview } from "@/lib/carte/queries";
import { formatCurrency } from "@/lib/carte/format";
import { MetricCard } from "@/components/ui/MetricCard";
import { CollectionSections } from "@/components/carte/CollectionSections";
import { PageHeader } from "@/components/ui/PageHeader";
import { FAB } from "@/components/ui/FAB";
import { Plus } from "lucide-react";

export const metadata: Metadata = { title: "Carte" };

export default async function CartePage() {
  const { hero, resto, valoreTotale, numeroCarte } = await getCollectionOverview();

  return (
    <div className="flex flex-col gap-8 max-md:pb-16">
      <PageHeader title="Carte" parent={{ href: "/oggi/collezione", label: "Collezione" }} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Collezione carte</h1>
        <p className="text-sm text-muted">Dragon Ball Super — Fusion World, prezzi da Cardmarket.</p>
      </div>

      <div data-fb-area="collezione.griglia" className="contents">
        <CollectionSections
          hero={hero}
          resto={resto}
          metricsSlot={
            <section data-fb-area="collezione.metriche" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <MetricCard label="Valore totale" value={formatCurrency(valoreTotale)} colorVar="--accent" importo />
              <MetricCard label="Numero carte" value={String(numeroCarte)} colorVar="--invest-stock" />
            </section>
          }
        />
      </div>

      <FAB href="/carte/nuova" label="Aggiungi carta" icon={<Plus className="h-6 w-6" strokeWidth={2.25} />} />
    </div>
  );
}
