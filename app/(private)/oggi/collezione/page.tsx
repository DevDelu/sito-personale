import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CollectionSections } from "@/components/carte/CollectionSections";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { formatCurrency } from "@/lib/carte/format";
import { getCollectionOverview } from "@/lib/carte/queries";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Collezione" };

// Unica pagina delle carte (24/12/2026, scelta di Lorenzo): il podio e sotto l'elenco
// completo. Prima c'erano la vetrina qui e il dettaglio in /carte, che ora porta qui.
export default async function CollezionePage() {
  const ov = await getCollectionOverview().catch(() => null);

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div className={s.home}>
        <header data-fb-area="oggi.collezione.titolo">
          <h1 className={v.titolo}>La tua collezione</h1>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className={s.sotto} style={{ fontSize: 15 }}>
              {ov && ov.carte.length > 0 && (
                <>
                  {ov.carte.length} {ov.carte.length === 1 ? "carta" : "carte"} · <span className="importo">{formatCurrency(ov.valoreTotale)}</span>
                </>
              )}
            </p>
            <Link prefetch={false} href="/carte/nuova" className={v.secondario}>
              <Plus size={18} aria-hidden="true" /> Aggiungi
            </Link>
          </div>
        </header>
        {ov === null && <p className={s.card}>Collezione non disponibile, riprova tra poco.</p>}
      </div>
      {ov && <CollectionSections carte={ov.carte} />}
    </div>
  );
}
