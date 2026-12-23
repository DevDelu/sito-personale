import type { Metadata } from "next";
import { getImpostazioniAgenda, getIntegrazioneGoogle } from "@/lib/agenda/queries";
import { getEventiCalendario } from "@/lib/agenda/calendario";
import { spostaGiorno } from "@/lib/agenda/giorni-interi";
import { AgendaBoard } from "@/components/agenda/AgendaBoard";
import { SyncAllApertura } from "@/components/agenda/SyncAllApertura";
import { SyncStatusBadge } from "@/components/agenda/SyncStatusBadge";
import { PromemoriaToggle } from "@/components/agenda/PromemoriaToggle";
import { PageHeader } from "@/components/ui/PageHeader";
import { oggiItaliaISO } from "@/lib/cron/data-italia";

export const metadata: Metadata = { title: "Agenda" };

// Mese corrente più i giorni dei mesi vicini visibili nella griglia. Gli altri
// mesi li chiede il calendario quando ci si arriva (/api/agenda/eventi).
function periodoIniziale() {
  const [anno, mese] = oggiItaliaISO().split("-").map(Number);
  const primo = (m: number) => new Date(Date.UTC(anno, m, 1)).toISOString().slice(0, 10);
  return { da: spostaGiorno(primo(mese - 1), -7), a: spostaGiorno(primo(mese), 15) };
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ google_error?: string }>;
}) {
  const { google_error } = await searchParams;
  const periodo = periodoIniziale();

  const [eventi, integrazione, impostazioni] = await Promise.all([
    getEventiCalendario(periodo.da, periodo.a),
    getIntegrazioneGoogle(),
    getImpostazioniAgenda(),
  ]);

  return (
    <div className="flex flex-col gap-4">
      {integrazione?.stato === "connesso" && <SyncAllApertura ultimoSync={integrazione.ultimo_sync} />}
      <PageHeader title="Agenda" action={<SyncStatusBadge integrazione={integrazione} />} />

      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-sm text-muted">Clicca su un giorno o su un orario per aggiungere un evento.</p>
        </div>
        <div className="flex items-center gap-2">
          <PromemoriaToggle attivoIniziale={impostazioni?.promemoria_note_attivo ?? true} />
          <SyncStatusBadge integrazione={integrazione} />
        </div>
      </div>

      {google_error && (
        <p className="rounded-xl border border-spesa/30 bg-spesa/10 px-3 py-2 text-sm text-spesa" role="alert">
          Collegamento Google non riuscito ({google_error}). Riprova con &ldquo;Connetti Google&rdquo;.
        </p>
      )}

      <div data-fb-area="agenda.board" className="contents">
        <AgendaBoard eventi={eventi} periodo={periodo} />
      </div>
    </div>
  );
}
