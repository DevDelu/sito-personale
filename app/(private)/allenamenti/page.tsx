import type { Metadata } from "next";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getImpegniFissi, getSchedeConMeta, getSessioniFatte } from "@/lib/allenamento/queries";
import { impegnoDiOggi, numeriMese, serieSettimane, settimana } from "@/lib/allenamento/panoramica";
import { PanoramicaAllenamento } from "@/components/allenamento/PanoramicaAllenamento";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";

const ALLENAMENTI_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "allenamenti")!.subsections!;

export const metadata: Metadata = { title: "Allenamento" };

// Panoramica nello stile della home (dic 2026): oggi, settimana, serie, numeri
// del mese e schede da avviare. Le funzioni sono quelle di prima.
export default async function AllenamentoPage() {
  const oggi = oggiItaliaISO();
  const [schede, sessioni, impegni] = await Promise.all([getSchedeConMeta(), getSessioniFatte(), getImpegniFissi().catch(() => [])]);
  // Scheda proposta per oggi: quella con l'impegno di oggi nel nome, altrimenti la meno recente avviabile.
  const impegno = impegnoDiOggi(oggi, impegni);
  const avviabili = schede.filter((x) => x.numEsercizi > 0);
  const perNome = impegno ? avviabili.find((x) => x.nome.toLowerCase().includes(impegno.titolo.toLowerCase().split(/\s|-/)[0])) : undefined;
  const meno = [...avviabili].sort((a, b) => (a.ultimoUtilizzo ?? "").localeCompare(b.ultimoUtilizzo ?? ""))[0];

  return (
    <div data-fb-area="allenamenti.overview.pagina" className="flex flex-1 flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <PageHeader title="Allenamento" />
      <SegmentedControl items={ALLENAMENTI_SEGMENTI} />
      <PanoramicaAllenamento
        oggi={oggi}
        settimana={settimana(oggi, sessioni, impegni)}
        serie={serieSettimane(sessioni, oggi)}
        mese={numeriMese(sessioni, oggi)}
        impegno={impegno ? { titolo: impegno.titolo, orario: impegno.orario } : null}
        schede={schede}
        suggerita={perNome ?? meno ?? null}
      />
    </div>
  );
}
