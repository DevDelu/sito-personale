import type { Metadata } from "next";
import { ImportForm } from "@/components/investimenti/ImportForm";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Investimenti · Importa" };

export default function InvestimentiImportaPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Importa investimenti" parent={{ href: "/altro", label: "Altro" }} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Importa transazioni</h1>
        <p className="text-sm text-muted">Carica un file Excel con le transazioni da aggiungere.</p>
      </div>
      <div data-fb-area="investimenti.importa.form" className="contents">
        <ImportForm />
      </div>
    </div>
  );
}
