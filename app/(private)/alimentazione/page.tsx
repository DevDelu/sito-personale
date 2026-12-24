import type { Metadata } from "next";
import Link from "next/link";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getAlimenti, getPastiTraDate, getPesoCorporeo, getRiepilogoTdee, sommaMacro } from "@/lib/alimentazione/queries";
import { giornate, giornatePassate, giornoDaMostrare, periodo, spostaGiorno, stimaTargetMacro } from "@/lib/alimentazione/giornate";
import { aderenzaMedia, getTemplatePasti } from "@/lib/alimentazione/template";
import { TEMPLATE_ATTIVO } from "@/lib/alimentazione/template-attivo";
import type { Alimento, Pasto } from "@/lib/alimentazione/types";
import { CardPeso } from "@/components/alimentazione/CardPeso";
import { GiornataPasti } from "@/components/alimentazione/GiornataPasti";
import { GiorniScorsi } from "@/components/alimentazione/GiorniScorsi";
import { GraficoMacro } from "@/components/alimentazione/GraficoMacro";
import { ScegliGiorno } from "@/components/alimentazione/ScegliGiorno";
import s from "@/components/oggi/giornata.module.css";
import { Toast } from "@/components/toast";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";

const ALIMENTAZIONE_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "alimentazione")!.subsections!.filter(
  (s) => !s.label.startsWith("+")
);

export const metadata: Metadata = { title: "Alimentazione" };

export default async function AlimentazionePage({
  searchParams,
}: {
  searchParams: Promise<{ added?: string; giorno?: string }>;
}) {
  const { added, giorno: richiesto } = await searchParams;
  // Fuso Europe/Rome (stesso criterio dei cron), mai UTC.
  const oggi = oggiItaliaISO();
  const giorno = giornoDaMostrare(richiesto, oggi);
  const settimana = periodo(giorno, oggi, 7);
  const mese = periodo(giorno, oggi, 30);
  // Una lettura sola: copre i due periodi del grafico e i 30 giorni prima.
  const da = [settimana.da, mese.da, spostaGiorno(giorno, -30)].sort()[0];
  const a = settimana.a > mese.a ? settimana.a : mese.a;

  const [riepilogo, pasti, alimenti, pesi] = await Promise.all([getRiepilogoTdee(), getPastiTraDate(da, a), getAlimenti(), getPesoCorporeo()]);

  const pastiGiorno = pasti.filter((p) => p.data === giorno).sort((x, y) => x.created_at.localeCompare(y.created_at));
  const consumo = sommaMacro(pastiGiorno);
  const target = riepilogo.ok ? stimaTargetMacro(riepilogo.targetKcal, riepilogo.pesoKg) : null;

  return (
    <div data-fb-area="alimentazione.overview.pagina" className="flex flex-col gap-6">
      {added && <Toast message="Pasto aggiunto" />}
      <PageHeader title="Alimentazione" />
      <SegmentedControl items={ALIMENTAZIONE_SEGMENTI} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Alimentazione</h1>
        <p className="text-sm text-muted">Cosa hai mangiato, giorno per giorno.</p>
      </div>

      <div className={s.home}>
        <ScegliGiorno giorno={giorno} oggi={oggi} />
      </div>
      <GiornataPasti
        pasti={pastiGiorno}
        alimenti={alimenti}
        targetKcal={target?.kcal ?? null}
        giorno={giorno}
        oggi={oggi}
        macro={{
          proteine: consumo.proteine_g,
          carboidrati: consumo.carboidrati_g,
          grassi: consumo.grassi_g,
          target: target ? { proteine: target.proteine_g, carboidrati: target.carboidrati_g, grassi: target.grassi_g } : null,
        }}
      />
      <div className={s.home}>
        <GraficoMacro
          settimana={giornate(pasti, settimana.da, settimana.a)}
          mese={giornate(pasti, mese.da, mese.a)}
          giorno={giorno}
          oggi={oggi}
          target={target}
        />
        <CardPeso pesi={pesi} oggi={oggi} />
        <GiorniScorsi giornate={giornatePassate(pasti, giorno, 7)} oggi={oggi} />
      </div>

      {TEMPLATE_ATTIVO && <Aderenza pasti={pasti} alimenti={alimenti} oggi={giorno} />}
    </div>
  );
}

async function Aderenza({ pasti, alimenti, oggi }: { pasti: Pasto[]; alimenti: Alimento[]; oggi: string }) {
  const templates = await getTemplatePasti();
  const media = (giorni: number) => {
    const da = spostaGiorno(oggi, 1 - giorni);
    return aderenzaMedia(pasti.filter((p) => p.data >= da && p.data <= oggi), templates, alimenti, da, oggi);
  };
  return <AderenzaCard settimana={media(7)} mese={media(30)} />;
}

// "N/D" quando non c'è ancora abbastanza dato (nessun template configurato
// per i giorni/pasti loggati, o nessun pasto nel periodo) invece di un
// numero fuorviante — stesso spirito del ramo "non calcolabile" del TDEE.
function AderenzaCard({ settimana, mese }: { settimana: number | null; mese: number | null }) {
  return (
    <div data-fb-area="alimentazione.overview.aderenza" className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[22px] font-semibold md:font-display md:text-sm md:font-medium md:text-muted">Aderenza al piano</h2>
        <Link prefetch={false} href="/alimentazione/template" className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-accent hover:underline md:text-xs">
          Gestisci template
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <AderenzaValue label="Ultimi 7 giorni" valore={settimana} />
        <AderenzaValue label="Ultimi 30 giorni" valore={mese} />
      </div>
    </div>
  );
}

function AderenzaValue({ label, valore }: { label: string; valore: number | null }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className="font-figures text-2xl font-semibold">
        {valore === null ? <span className="text-muted">N/D</span> : `${Math.round(valore * 100)}%`}
      </span>
    </div>
  );
}
