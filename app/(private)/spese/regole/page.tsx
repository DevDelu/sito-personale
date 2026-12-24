import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCategorie } from "@/lib/spese/queries";
import { regoleUtente } from "@/lib/categorization/regole-queries";
import { RegoleCategorie } from "@/components/spese/RegoleCategorie";

export const metadata: Metadata = { title: "Spese · Regole" };

export default async function RegolePage() {
  const [categorie, { regole, mancaTabella }] = await Promise.all([getCategorie(), regoleUtente()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Regole" parent={{ href: "/altro", label: "Altro" }} />
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-xl font-semibold tracking-tight">Regole di categorizzazione</h1>
        <p className="text-sm text-muted">
          Quando importi gli estratti grezzi, le tue regole vengono prima di quelle automatiche.
        </p>
      </div>
      <div data-fb-area="spese.regole.elenco" className="contents">
        {mancaTabella ? (
          <p className="card p-4 text-[15px]">
            Manca la migration 039 su Supabase (supabase/039_regole_categorie.sql): eseguila nell&apos;SQL Editor e ricarica.
          </p>
        ) : (
          <RegoleCategorie regole={regole} categorie={categorie} />
        )}
      </div>
    </div>
  );
}
