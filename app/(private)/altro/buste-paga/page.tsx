import type { Metadata } from "next";
import { BustePaga } from "@/components/buste-paga/BustePaga";
import { ComandiTesta } from "@/components/shell/ComandiTesta";
import { PageHeader } from "@/components/ui/PageHeader";
import { getBuste, getNote } from "@/lib/buste-paga/queries";
import { requireUser } from "@/lib/supabase/dal";
import { isOwner } from "@/lib/supabase/owner";

export const metadata: Metadata = { title: "Buste paga" };

export default async function BustePagaPage() {
  // Il tester degli agenti apre la pagina ma non vede stipendio e assenze.
  const user = await requireUser();
  const { buste, mancaTabella } = isOwner(user.email) ? await getBuste() : { buste: [], mancaTabella: false };
  const note = buste.length ? await getNote() : [];

  return (
    <div className="flex flex-col gap-6 md:mx-auto md:w-full md:max-w-4xl">
      <PageHeader title="Buste paga" parent={{ href: "/altro", label: "Altro" }} action={<ComandiTesta />} />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Buste paga</h1>
      <div data-fb-area="altro.buste-paga.pagina" className="contents">
        {mancaTabella ? (
          <p className="card p-4 text-[15px]">
            Manca la migration 050 su Supabase (supabase/050_buste_paga.sql): eseguila nell&apos;SQL Editor e ricarica.
          </p>
        ) : (
          <BustePaga buste={buste} note={note} />
        )}
      </div>
    </div>
  );
}
