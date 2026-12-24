import type { Metadata } from "next";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getAlimenti, getPasti, getPastiTraDate } from "@/lib/alimentazione/queries";
import { getTemplatePasti } from "@/lib/alimentazione/template";
import { TEMPLATE_ATTIVO } from "@/lib/alimentazione/template-attivo";
import { giornoDaMostrare, indirizzoGiorno } from "@/lib/alimentazione/giornate";
import { leggiMomento } from "@/lib/alimentazione/momenti";
import { AddMealForm } from "./add-meal-form";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Alimentazione · Aggiungi pasto" };

export default async function AggiungiPastoPage({ searchParams }: { searchParams: Promise<{ tipo?: string; giorno?: string }> }) {
  const { tipo, giorno } = await searchParams;
  const momentoIniziale = leggiMomento(tipo) ?? undefined;
  // Fuso Europe/Rome come nel resto del modulo: in UTC tra mezzanotte e le 1-2
  // italiane "oggi" era ieri e gli alimenti usati di recente slittavano.
  const oggi = oggiItaliaISO();
  const dataIniziale = giornoDaMostrare(giorno, oggi);
  const adesso = new Date(`${oggi}T00:00:00Z`);
  adesso.setUTCDate(adesso.getUTCDate() - 30);
  const da = adesso.toISOString().slice(0, 10);
  const [alimenti, { rows: recenti }, pastiMese, templates] = await Promise.all([
    getAlimenti(),
    getPasti({ page: 1, pageSize: 20 }),
    getPastiTraDate(da, oggi),
    TEMPLATE_ATTIVO ? getTemplatePasti() : [],
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Aggiungi pasto" parent={{ href: indirizzoGiorno(dataIniziale, oggi), label: "Alimentazione" }} />
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Aggiungi pasto</h1>
        <p className="text-sm text-muted">
          Scegli un alimento dal catalogo o creane uno nuovo al volo, indica la quantità e salva.
        </p>
      </div>
      <div data-fb-area="alimentazione.aggiungi.form" className="contents">
        <AddMealForm alimenti={alimenti} pastiRecenti={recenti} pastiMese={pastiMese} oggi={oggi} templates={templates} momentoIniziale={momentoIniziale} dataIniziale={dataIniziale} />
      </div>
    </div>
  );
}
