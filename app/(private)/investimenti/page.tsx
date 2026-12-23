import type { Metadata } from "next";
import { getPortfolioHistoryByAsset, getPosizioniCorrenti, getTransazioni } from "@/lib/investimenti/queries";
import { variazioneTotale } from "@/lib/investimenti/variazione-giorno";
import { SummaryCards } from "@/components/investimenti/SummaryCards";
import { PositionsTable } from "@/components/investimenti/PositionsTable";
import { AggiornaPrezzi } from "@/components/investimenti/AggiornaPrezzi";
import { GraficiInvestimenti } from "@/components/investimenti/GraficiInvestimenti";
import { PageHeader } from "@/components/ui/PageHeader";
import { ComandiTesta } from "@/components/shell/ComandiTesta";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";

export const metadata: Metadata = { title: "Investimenti" };

const INVESTIMENTI_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "investimenti")!.subsections!;

export default async function InvestimentiPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;

  const [posizioni, storico, transazioni] = await Promise.all([
    getPosizioniCorrenti(),
    getPortfolioHistoryByAsset(from, to),
    getTransazioni(),
  ]);

  const totaleInvestito = posizioni.reduce((s, p) => s + p.costoTotaleCarico, 0);
  const valoreAttuale = posizioni.reduce((s, p) => s + (p.valoreAttuale ?? 0), 0);

  const posizioniConGain = posizioni.filter((p) => p.plusvalenzaAssoluta !== null);
  const plusvalenzaAssoluta =
    posizioniConGain.length > 0 ? posizioniConGain.reduce((s, p) => s + (p.plusvalenzaAssoluta ?? 0), 0) : null;
  const costoNotoTotale = posizioniConGain.reduce((s, p) => s + p.costoTotaleCarico, 0);
  const plusvalenzaPercentuale =
    plusvalenzaAssoluta !== null && costoNotoTotale > 0 ? (plusvalenzaAssoluta / costoNotoTotale) * 100 : null;

  const oggi = variazioneTotale(posizioni.map((p) => ({ variazione: p.variazioneOggi, valoreAttuale: p.valoreAttuale })));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Investimenti" action={<ComandiTesta />} />
      <SegmentedControl items={INVESTIMENTI_SEGMENTI} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Investimenti</h1>
        <p className="text-sm text-muted">Posizioni correnti, calcolate con il metodo FIFO.</p>
      </div>

      <div data-fb-area="investimenti.overview.aggiorna-prezzi" className="contents">
        <AggiornaPrezzi />
      </div>

      <div data-fb-area="investimenti.overview.riepilogo" className="contents">
        <SummaryCards
          totaleInvestito={totaleInvestito}
          valoreAttuale={valoreAttuale}
          plusvalenzaAssoluta={plusvalenzaAssoluta}
          plusvalenzaPercentuale={plusvalenzaPercentuale}
          oggi={oggi}
        />
      </div>

      <GraficiInvestimenti posizioni={posizioni} punti={storico.punti} gruppi={storico.gruppi} />

      <section data-fb-area="investimenti.posizioni" className="flex flex-col gap-3">
        <h2 className="font-display text-sm font-medium text-muted">Posizioni</h2>
        <PositionsTable posizioni={posizioni} transazioni={transazioni} />
      </section>
    </div>
  );
}
