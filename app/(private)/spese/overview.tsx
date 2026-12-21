"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { SummaryCards } from "@/components/spese/SummaryCards";
import { FilterBar, type Range } from "@/components/spese/FilterBar";
import { RecurringCard } from "@/components/spese/RecurringCard";
import Link from "next/link";
import { caricamentoInRitardo, etichettaUltimoCaricamento } from "@/lib/spese/ultimo-import";
import type { Ricorrente } from "@/lib/spese/ricorrenti";
import type { Categoria, Deposito, Spesa } from "@/lib/types";

// Un solo boundary per i tre grafici (non uno a componente): recharts pesa
// ~400KB e deve finire in un unico chunk separato dal bundle principale
// della route, non triplicato. ChartsSkeleton mantiene l'altezza indicativa
// per evitare layout shift durante il caricamento.
const ChartsSection = dynamic(() => import("@/components/spese/ChartsSection").then((m) => m.ChartsSection), {
  ssr: false,
  loading: ChartsSkeleton,
});

function ChartsSkeleton() {
  return (
    <>
      <div className="card h-72 w-full animate-pulse" />
      <div className="card h-72 w-full animate-pulse" />
      <div className="card h-72 w-full animate-pulse" />
    </>
  );
}

export function Overview({
  spese,
  categorie,
  depositi,
  ricorrenti,
  range,
  precedente,
  giorniDaCaricamento,
}: {
  spese: Spesa[];
  categorie: Categoria[];
  depositi: Deposito[];
  ricorrenti: Ricorrente[];
  range: Range;
  precedente: { entrate: number; uscite: number } | null;
  giorniDaCaricamento: number | null;
}) {
  const [categorieList, setCategorieList] = useState(categorie);
  const [prevCategorie, setPrevCategorie] = useState(categorie);

  // Risincronizza con il server ad ogni router.refresh() (es. dopo un
  // salvataggio/eliminazione dal popup di dettaglio), mantenendo però le
  // categorie create localmente nel frattempo. Pattern "adjusting state when
  // a prop changes" (react.dev/learn/you-might-not-need-an-effect).
  if (categorie !== prevCategorie) {
    setPrevCategorie(categorie);
    setCategorieList(categorie);
  }

  function handleCategoriaCreata(nuova: Categoria) {
    setCategorieList((prev) =>
      prev.some((c) => c.id === nuova.id)
        ? prev
        : [...prev, nuova].sort((a, b) => a.nome.localeCompare(b.nome))
    );
  }

  const totaleSpese = useMemo(() => spese.reduce((s, r) => s + r.importo, 0), [spese]);
  const totaleEntrate = useMemo(() => depositi.reduce((s, r) => s + r.importo, 0), [depositi]);

  return (
    <div className="flex flex-col gap-8">
      <div data-fb-area="spese.overview.filtri" className="contents">
        <FilterBar range={range} />
        {giorniDaCaricamento !== null ? (
          caricamentoInRitardo(giorniDaCaricamento) ? (
            <Link
              prefetch={false}
              href="/spese/importa"
              className="-mt-5 flex min-h-11 items-center text-[13px] font-medium text-accent"
            >
              {etichettaUltimoCaricamento(giorniDaCaricamento)} · carica ora
            </Link>
          ) : (
            <p className="-mt-5 text-[13px] text-muted">{etichettaUltimoCaricamento(giorniDaCaricamento)}</p>
          )
        ) : null}
      </div>

      <div data-fb-area="spese.overview.riepilogo" className="contents">
        <SummaryCards entrate={totaleEntrate} uscite={totaleSpese} precedente={precedente} />
      </div>

      <div data-fb-area="spese.overview.ricorrenti" className="contents">
        <RecurringCard ricorrenti={ricorrenti} />
      </div>

      <ChartsSection
        spese={spese}
        categorieList={categorieList}
        depositi={depositi}
        range={range}
        onCategoriaCreata={handleCategoriaCreata}
      />
    </div>
  );
}
