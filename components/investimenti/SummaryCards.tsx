import { formatCurrency, formatPercent } from "@/lib/investimenti/format";
import { VariazioneOggi } from "./VariazioneOggi";

// Una card sola (24/12/2026): il valore di adesso in grande, sotto quanto è stato
// messo e quanto ha reso.
export function SummaryCards({
  totaleInvestito,
  valoreAttuale,
  plusvalenzaAssoluta,
  plusvalenzaPercentuale,
  oggi = null,
}: {
  totaleInvestito: number;
  valoreAttuale: number;
  plusvalenzaAssoluta: number | null;
  plusvalenzaPercentuale: number | null;
  oggi?: { importo: number; percentuale: number | null } | null;
}) {
  const coloreGuadagno = plusvalenzaAssoluta === null ? "text-muted" : plusvalenzaAssoluta >= 0 ? "text-entrata" : "text-spesa";

  return (
    <div className="card animate-slide-up flex flex-col gap-4 p-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Valore attuale</span>
        <span className="importo text-[40px] leading-none" style={{ fontFamily: "var(--app-serif)" }}>
          {formatCurrency(valoreAttuale)}
        </span>
        {oggi && <VariazioneOggi importo={oggi.importo} percentuale={oggi.percentuale} className="text-sm" />}
      </div>
      <dl className="grid grid-cols-2 gap-4 md:flex md:gap-10">
        <div className="flex flex-col gap-1">
          <dt className="text-[13px] text-muted">Investito</dt>
          <dd className="importo font-figures text-lg font-semibold">{formatCurrency(totaleInvestito)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[13px] text-muted">Guadagno in tutto</dt>
          <dd className={`font-figures text-lg font-semibold ${coloreGuadagno}`}>
            {plusvalenzaAssoluta === null ? (
              "n/d"
            ) : (
              <>
                <span className="importo">{formatCurrency(plusvalenzaAssoluta)}</span> <span className="text-sm">({formatPercent(plusvalenzaPercentuale ?? 0)})</span>
              </>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
