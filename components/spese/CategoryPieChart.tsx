"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { resolveCategoryColor } from "@/lib/category-style";
import { mappaColoriCategorie } from "@/lib/category-palette";
import { useColoriCategorie } from "@/hooks/useColoriCategorie";
import { categorieOrdinatePerTotale, formatCurrency, type CategoriaTotale } from "@/lib/spese-utils";
import {
  TransactionList,
  depositoToItem,
  spesaToItem,
  type TransactionListItem,
} from "./TransactionList";
import { TransactionDetailModal } from "./TransactionDetailModal";
import { CategoryMultiSelect } from "./CategoryMultiSelect";
import type { Categoria, Deposito, Spesa } from "@/lib/types";
import type { Range } from "./FilterBar";

type TipoFiltro = "spesa" | "entrata" | "entrambi";

const TIPO_OPTIONS: { id: TipoFiltro; label: string }[] = [
  { id: "spesa", label: "Uscite" },
  { id: "entrata", label: "Entrate" },
  { id: "entrambi", label: "Entrambi" },
];

function transactionsByCategory(items: TransactionListItem[]): Map<string, TransactionListItem[]> {
  const map = new Map<string, TransactionListItem[]>();
  for (const item of items) {
    const nome = item.categoria_nome ?? "Senza categoria";
    const list = map.get(nome) ?? [];
    list.push(item);
    map.set(nome, list);
  }
  return map;
}

function startOfWeekIso(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  const isoDay = (d.getUTCDay() + 6) % 7; // 0 = lunedì
  d.setUTCDate(d.getUTCDate() - isoDay);
  return d.toISOString().slice(0, 10);
}

function weekRangeLabel(weekStartIso: string, todayWeekStartIso: string): string {
  if (weekStartIso === todayWeekStartIso) return "Questa settimana";

  const prevWeekStart = new Date(`${todayWeekStartIso}T00:00:00Z`);
  prevWeekStart.setUTCDate(prevWeekStart.getUTCDate() - 7);
  if (weekStartIso === prevWeekStart.toISOString().slice(0, 10)) return "Settimana scorsa";

  const start = new Date(`${weekStartIso}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
  return `${fmt(start)} – ${fmt(end)}`;
}

function groupByWeek(items: TransactionListItem[]): { label: string; items: TransactionListItem[] }[] {
  const todayWeekStart = startOfWeekIso(new Date().toISOString().slice(0, 10));
  const groups = new Map<string, TransactionListItem[]>();
  for (const item of items) {
    const weekStart = startOfWeekIso(item.data);
    const list = groups.get(weekStart) ?? [];
    list.push(item);
    groups.set(weekStart, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([weekStart, groupItems]) => ({
      label: weekRangeLabel(weekStart, todayWeekStart),
      items: groupItems,
    }));
}

function CategorySummaryTable({
  data,
  totale,
  coloreDi,
}: {
  data: CategoriaTotale[];
  totale: number;
  coloreDi: (c: CategoriaTotale) => string;
}) {
  if (data.length === 0) {
    return <p className="text-sm text-muted">Nessun movimento nel periodo selezionato.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted">
          <th className="pb-2 font-medium">Categoria</th>
          <th className="px-3 pb-2 text-right font-medium">Totale</th>
          <th className="pb-2 text-right font-medium">%</th>
        </tr>
      </thead>
      <tbody>
        {data.map((c) => (
          <tr key={c.nome} className="border-t border-border/60">
            {/* w-full + max-w-0: la colonna prende lo spazio che resta e il nome lungo si tronca. */}
            <td className="w-full max-w-0 py-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: coloreDi(c) }}
                />
                <span className="truncate">{c.nome}</span>
              </div>
            </td>
            <td className="importo font-figures py-1.5 px-3 text-right whitespace-nowrap">{formatCurrency(c.totale)}</td>
            <td className="font-figures py-1.5 text-right text-muted">
              {totale > 0 ? `${((c.totale / totale) * 100).toFixed(1).replace(".", ",")}%` : "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CategoryPieChart({
  spese,
  depositi,
  categorie,
  range,
  onCategoriaCreata,
}: {
  spese: Spesa[];
  depositi: Deposito[];
  categorie: Categoria[];
  range: Range;
  onCategoriaCreata?: (categoria: Categoria) => void;
}) {
  const router = useRouter();
  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltro>("spesa");
  const [categorieSelezionate, setCategorieSelezionate] = useState<string[]>([]);
  const [categoriaSelezionata, setCategoriaSelezionata] = useState<string | null>(null);
  const [dettaglio, setDettaglio] = useState<TransactionListItem | null>(null);

  const itemsTutti = useMemo(
    () => [...spese.map(spesaToItem), ...depositi.map(depositoToItem)],
    [spese, depositi]
  );

  const itemsTipoFiltrati = useMemo(
    () => (tipoFiltro === "entrambi" ? itemsTutti : itemsTutti.filter((i) => i.tipo === tipoFiltro)),
    [itemsTutti, tipoFiltro]
  );

  const opzioniCategorie = useMemo(
    () => categorieOrdinatePerTotale(itemsTipoFiltrati),
    [itemsTipoFiltrati]
  );

  const items = useMemo(
    () =>
      categorieSelezionate.length === 0
        ? itemsTipoFiltrati
        : itemsTipoFiltrati.filter((i) =>
            categorieSelezionate.includes(i.categoria_nome ?? "Senza categoria")
          ),
    [itemsTipoFiltrati, categorieSelezionate]
  );

  const data = useMemo(() => categorieOrdinatePerTotale(items), [items]);
  const totale = data.reduce((s, d) => s + d.totale, 0);
  const transactions = useMemo(() => transactionsByCategory(items), [items]);
  // Un colore diverso per ogni fetta, calcolato su tutte le categorie (non
  // solo quelle nel periodo) così resta stabile cambiando filtri.
  const colori = useMemo(() => mappaColoriCategorie(categorie), [categorie]);
  const coloreDiCategoria = useColoriCategorie(categorie);
  const coloreDi = (c: CategoriaTotale) => colori.get(c.nome) ?? resolveCategoryColor(c.nome, c.colore);

  function handleSliceClick(index: number) {
    const entry = data[index];
    if (!entry) return;
    setCategoriaSelezionata((prev) => (prev === entry.nome ? null : entry.nome));
  }

  function handleChanged() {
    router.refresh();
  }

  const itemsSelezionati = categoriaSelezionata ? transactions.get(categoriaSelezionata) ?? [] : [];
  const gruppi = range.preset === "7" ? null : groupByWeek(itemsSelezionati);

  const sliceSelezionata = categoriaSelezionata
    ? data.find((d) => d.nome === categoriaSelezionata)
    : undefined;
  const totaleCentro = sliceSelezionata ? sliceSelezionata.totale : totale;
  const etichettaCentro = sliceSelezionata ? sliceSelezionata.nome : "totale";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <CategoryMultiSelect
          options={opzioniCategorie}
          selected={categorieSelezionate}
          onChange={setCategorieSelezionate}
        />
        <div className="flex items-center gap-1 rounded-full border border-border p-0.5">
          {TIPO_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === tipoFiltro) return;
                setTipoFiltro(t.id);
                // Categorie di uscite e di entrate sono diverse: filtro e fetta scelta non valgono più.
                setCategorieSelezionate([]);
                setCategoriaSelezionata(null);
              }}
              className={`rounded-full px-3 py-1 text-sm max-md:min-h-11 max-md:px-4 transition-all duration-200 ease-out active:scale-95 ${
                tipoFiltro === t.id
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card relative h-60 w-full p-4">
        {data.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-muted">
            Nessun movimento nel periodo selezionato.
          </p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="totale"
                  nameKey="nome"
                  isAnimationActive
                  animationDuration={600}
                  animationEasing="ease-out"
                  // In percentuale: la ciambella resta dentro la card a ogni larghezza.
                  // I nomi stanno nella tabella sotto, non in una legenda che la schiacciava.
                  innerRadius="66%"
                  outerRadius="94%"
                  cornerRadius={5}
                  stroke="none"
                  paddingAngle={2}
                  onClick={(_, index) => handleSliceClick(index)}
                  style={{ cursor: "pointer" }}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.nome}
                      fill={coloreDi(entry)}
                      opacity={
                        categoriaSelezionata && categoriaSelezionata !== entry.nome ? 0.35 : 1
                      }
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div
              key={etichettaCentro}
              className="animate-pop-in pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            >
              <span className="importo font-figures text-lg font-bold">{formatCurrency(totaleCentro)}</span>
              <span className="max-w-[120px] truncate text-xs text-muted">{etichettaCentro}</span>
            </div>
          </>
        )}
      </div>

      <div className="card p-4">
        <CategorySummaryTable data={data} totale={totale} coloreDi={coloreDi} />
      </div>

      {categoriaSelezionata && (
        <div className="card animate-slide-down flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">{categoriaSelezionata}</h3>
            <button
              type="button"
              onClick={() => setCategoriaSelezionata(null)}
              className="rounded-full px-2 py-1 text-xs text-muted max-md:min-h-11 max-md:px-4 transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              Chiudi
            </button>
          </div>

          {itemsSelezionati.length === 0 ? (
            <p className="text-xs text-muted">Nessuna transazione in questa categoria nel periodo.</p>
          ) : gruppi ? (
            <div className="flex flex-col gap-3">
              {gruppi.map((gruppo) => (
                <div key={gruppo.label} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted">{gruppo.label}</span>
                  <TransactionList items={gruppo.items} onItemClick={setDettaglio} coloreDi={coloreDiCategoria} />
                </div>
              ))}
            </div>
          ) : (
            <TransactionList items={itemsSelezionati} onItemClick={setDettaglio} coloreDi={coloreDiCategoria} />
          )}
        </div>
      )}

      {dettaglio && (
        <TransactionDetailModal
          transazione={dettaglio}
          categorie={categorie}
          onClose={() => setDettaglio(null)}
          onCategoriaCreata={onCategoriaCreata}
          onChanged={handleChanged}
        />
      )}
    </div>
  );
}
