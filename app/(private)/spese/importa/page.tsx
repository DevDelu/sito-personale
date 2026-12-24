import type { Metadata } from "next";
import { getCategorie } from "@/lib/spese/queries";
import { ImportForm } from "./import-form";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Spese · Importa" };

export default async function ImportaPage() {
  const categorie = await getCategorie();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Importa spese" parent={{ href: "/altro", label: "Altro" }} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-xl font-semibold tracking-tight">Importa</h1>
        <p className="text-sm text-muted">
          Carica l&apos;Excel già categorizzato, oppure i CSV/XLSX grezzi di Crypto.com e Intesa
          Sanpaolo per una categorizzazione automatica.
        </p>
      </div>
      <div data-fb-area="spese.importa.form" className="contents">
        <ImportForm categorie={categorie} />
      </div>
    </div>
  );
}
