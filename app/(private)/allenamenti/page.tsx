import type { Metadata } from "next";
import Link from "next/link";
import { Play } from "lucide-react";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getSchedeConMeta, getSessioni } from "@/lib/allenamento/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { MetricCard } from "@/components/ui/MetricCard";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";

const ALLENAMENTI_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "allenamenti")!.subsections!;

export const metadata: Metadata = { title: "Allenamento" };

function formatUltimoUtilizzo(iso: string | null): string {
  if (!iso) return "Mai usata";
  return `Ultimo utilizzo: ${new Date(`${iso}T00:00:00Z`).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}`;
}

function formatData(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default async function AllenamentoPage() {
  const [schede, sessioni] = await Promise.all([getSchedeConMeta(), getSessioni()]);

  // Mese corrente nel fuso Europe/Rome: in UTC la notte del 1 del mese contava ancora il mese scorso.
  const meseCorrente = oggiItaliaISO().slice(0, 7);
  const sessioniMese = sessioni.filter((s) => s.data.slice(0, 7) === meseCorrente);
  const ultimaSessione = sessioni[0] ?? null;
  const nomeSchedaUltima = ultimaSessione
    ? (schede.find((s) => s.id === ultimaSessione.scheda_id)?.nome ?? "Scheda eliminata")
    : null;

  if (schede.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PageHeader title="Allenamento" />
        <SegmentedControl items={ALLENAMENTI_SEGMENTI} />

        <div data-fb-area="allenamenti.overview.schede" className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Allenamento</h1>
          <p className="max-w-sm text-sm text-muted">
            Nessuna scheda configurata. Creane una per iniziare ad allenarti.
          </p>
          <Link prefetch={false} href="/allenamenti/schede" className="btn-primary !px-6 !py-3 text-base">
            Vai a Le mie schede
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader title="Allenamento" />
      <SegmentedControl items={ALLENAMENTI_SEGMENTI} />

      <div data-fb-area="allenamenti.overview.metriche" className="grid grid-cols-2 gap-3">
        <MetricCard
          label="Questo mese"
          value={String(sessioniMese.length)}
          colorVar="--accent"
          note={sessioniMese.length === 1 ? "sessione" : "sessioni"}
        />
        <div className="card flex flex-col gap-0.5 px-4 py-3">
          <span className="text-[13px] text-muted">Ultimo allenamento</span>
          {ultimaSessione ? (
            <>
              <span className="truncate font-display text-base font-semibold">{nomeSchedaUltima}</span>
              <span className="text-[13px] text-muted">{formatData(ultimaSessione.data)}</span>
            </>
          ) : (
            <span className="font-display text-base font-semibold text-muted">Nessuno ancora</span>
          )}
        </div>
      </div>

      <div data-fb-area="allenamenti.overview.schede" className="flex flex-1 flex-col justify-center gap-6 md:flex-none md:justify-start">
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Avvia allenamento</h1>
          <p className="text-sm text-muted">Scegli la scheda da usare per questa sessione.</p>
        </div>

        <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          {schede.map((scheda) => {
            const avviabile = scheda.numEsercizi > 0;
            return (
              <div key={scheda.id} data-fb-entita={`scheda:${scheda.id}`} className="card card-hover flex flex-col gap-3 p-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-display text-base font-semibold">{scheda.nome}</span>
                  {scheda.descrizione && <p className="text-sm text-muted">{scheda.descrizione}</p>}
                </div>
                <span className="text-[13px] text-muted">
                  {scheda.numEsercizi} {scheda.numEsercizi === 1 ? "esercizio" : "esercizi"} ·{" "}
                  {formatUltimoUtilizzo(scheda.ultimoUtilizzo)}
                </span>

                {avviabile ? (
                  <Link
                    prefetch={false}
                    href={`/allenamenti/sessione/nuova?scheda=${scheda.id}`}
                    className="btn-primary mt-auto flex items-center justify-center gap-2"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Avvia
                  </Link>
                ) : (
                  <p className="mt-auto text-[13px] text-muted">Aggiungi almeno un esercizio per poterla avviare.</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
