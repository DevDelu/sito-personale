import type { Metadata } from "next";
import { getBudgetMensile, getCorrezioniRicorrenti, getOverviewData, getSpesePerRicorrenti, getUltimoInserimentoImport } from "@/lib/spese/queries";
import { caricamentoInRitardo, etichettaUltimoCaricamento, giorniDalCaricamento } from "@/lib/spese/ultimo-import";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { elencoRicorrenti } from "@/lib/spese/ricorrenti";
import { infoMese, meseValido } from "@/lib/spese/mese";
import { SpeseMese } from "@/components/spese/SpeseMese";
import { Toast } from "@/components/toast";
import { PageHeader } from "@/components/ui/PageHeader";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";

// Spese in stile life planner (dic 2026): un mese alla volta, "Dove vanno i soldi".
// Importa, Regole e Attesi stanno in Altro; qui restano Overview e Gestione.
const SPESE_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "spese")!.subsections!.filter((s) => !s.label.startsWith("+"));

export const metadata: Metadata = { title: "Spese" };

export default async function SpesePage({ searchParams }: { searchParams: Promise<{ added?: string; mese?: string }> }) {
  const { added, mese: meseParam } = await searchParams;
  // Fuso Europe/Rome: il server è in UTC e dopo mezzanotte italiana "oggi" era ancora ieri.
  const oggi = oggiItaliaISO();
  const mese = meseValido(meseParam, oggi);
  const info = infoMese(mese);
  const fine = info.fine < oggi ? info.fine : oggi;

  const [{ spese, categorie, depositi }, spesePerRicorrenti, ultimoImport, budget, { correzioni }] = await Promise.all([
    getOverviewData(info.inizio, fine),
    getSpesePerRicorrenti(oggi),
    // Un errore in queste letture secondarie non deve rompere la pagina.
    getUltimoInserimentoImport().catch(() => null),
    getBudgetMensile().catch(() => ({ importo: null, mancaTabella: false })),
    getCorrezioniRicorrenti(),
  ]);
  const ricorrenti = elencoRicorrenti(spesePerRicorrenti, correzioni, oggi);
  const giorni = ultimoImport ? giorniDalCaricamento(ultimoImport) : null;

  return (
    <div data-fb-area="spese.overview.pagina" className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-6xl">
      {added && <Toast message="Movimento aggiunto" />}
      <PageHeader title="Dove vanno i soldi" action={<PrivacyToggle />} />
      <SegmentedControl items={SPESE_SEGMENTI} />
      <SpeseMese
        mese={mese}
        oggi={oggi}
        spese={spese}
        depositi={depositi}
        categorie={categorie}
        budget={budget.importo}
        ricorrenti={ricorrenti.attive}
        ricorrentiProbabili={ricorrenti.probabili.length}
        ultimoCaricamento={giorni === null ? null : { testo: etichettaUltimoCaricamento(giorni), inRitardo: caricamentoInRitardo(giorni) }}
      />
    </div>
  );
}
