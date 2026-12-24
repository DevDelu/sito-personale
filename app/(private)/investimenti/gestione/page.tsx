import type { Metadata } from "next";
import { getAssets, getRiconciliazioneAsset, getTransazioni } from "@/lib/investimenti/queries";
import { TransazioneTable } from "@/components/investimenti/TransazioneTable";
import { RiconciliazioneBanner } from "@/components/investimenti/RiconciliazioneBanner";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Investimenti · Tutte le operazioni" };

export default async function InvestimentiGestionePage() {
  const [transazioni, assets, riconciliazione] = await Promise.all([
    getTransazioni(),
    getAssets(),
    getRiconciliazioneAsset(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Tutte le operazioni" parent={{ href: "/investimenti", label: "Investimenti" }} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Tutte le operazioni</h1>
        <p className="text-sm text-muted">
          Ogni campo, incluso &ldquo;qualità del costo&rdquo;, è modificabile: aggiorna i dati stimati non
          appena hai quelli reali.
        </p>
      </div>

      <div data-fb-area="investimenti.gestione.riconciliazione" className="contents">
        <RiconciliazioneBanner righe={riconciliazione} />
      </div>

      <div data-fb-area="investimenti.gestione.tabella" className="contents">
        <TransazioneTable rows={transazioni} assets={assets} />
      </div>
    </div>
  );
}
