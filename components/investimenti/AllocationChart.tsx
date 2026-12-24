"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/investimenti/format";
import { GRUPPI, gruppoPortafoglio, type GruppoPortafoglio } from "@/lib/investimenti/gruppi";
import type { Posizione } from "@/lib/investimenti/types";

type Fetta = { gruppo: GruppoPortafoglio; nome: string; totale: number; percentuale: number };

// Azioni, ETF, ETC e cripto; la suddivisione per titolo sta nella tabella Posizioni.
function allocationByGruppo(posizioni: Posizione[]): Fetta[] {
  const totals = new Map<GruppoPortafoglio, number>();
  for (const p of posizioni) {
    const gruppo = gruppoPortafoglio(p.asset.tipo);
    const valore = p.valoreAttuale ?? p.costoTotaleCarico;
    totals.set(gruppo, (totals.get(gruppo) ?? 0) + valore);
  }
  const totaleComplessivo = [...totals.values()].reduce((s, v) => s + v, 0);
  return [...totals.entries()]
    .map(([gruppo, totale]) => ({
      gruppo,
      nome: GRUPPI[gruppo].label,
      totale,
      percentuale: totaleComplessivo > 0 ? (totale / totaleComplessivo) * 100 : 0,
    }))
    .sort((a, b) => b.totale - a.totale);
}

export function AllocationChart({ posizioni }: { posizioni: Posizione[] }) {
  const data = allocationByGruppo(posizioni);

  if (data.length === 0) {
    return (
      <div className="card flex h-72 w-full items-center justify-center p-4">
        <p className="text-sm text-muted">Nessuna posizione aperta.</p>
      </div>
    );
  }

  return (
    <div className="card flex w-full flex-1 flex-col justify-center gap-6 p-5">
      <div
        className="relative mx-auto h-52 w-52 max-w-full"
        role="img"
        aria-label={`Ciambella dell'allocazione per tipo: ${data.map((d) => `${d.nome} ${d.percentuale.toFixed(1).replace(".", ",")}%`).join(", ")}`}
      >
        {/* Alone bordeaux dietro l'anello, come le altre card di vetro. */}
        <div className="absolute inset-3 rounded-full bg-accent opacity-20 blur-2xl" aria-hidden="true" />
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={[{ v: 1 }]}
              dataKey="v"
              innerRadius="80%"
              outerRadius="96%"
              isAnimationActive={false}
              fill="var(--app-velo)"
              stroke="none"
            />
            <Pie
              data={data}
              dataKey="totale"
              nameKey="nome"
              isAnimationActive
              animationDuration={600}
              animationEasing="ease-out"
              startAngle={90}
              endAngle={-270}
              innerRadius="80%"
              outerRadius="96%"
              cornerRadius={8}
              paddingAngle={data.length > 1 ? 3 : 0}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.gruppo} fill={GRUPPI[entry.gruppo].colore} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {/* Il valore totale sta già in cima alla pagina: qui la quota più grande. */}
          <span className="text-[26px] leading-none" style={{ fontFamily: "var(--app-serif)" }}>
            {data[0].percentuale.toFixed(0)}%
          </span>
          <span className="mt-1 text-[12px] text-muted">{data[0].nome}</span>
        </div>
      </div>
      {/* Nome, quota e valore per ogni tipo, con la barra per confrontarli a colpo d'occhio. */}
      <ul className="flex flex-col gap-3" aria-label="Allocazione per tipo">
        {data.map((d) => (
          <li key={d.gruppo} className="flex flex-col gap-1.5 text-sm">
            <span className="flex items-baseline gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: GRUPPI[d.gruppo].colore }} aria-hidden="true" />
              <span className="font-medium">{d.nome}</span>
              <span className="importo font-figures ml-auto">{formatCurrency(d.totale)}</span>
              <span className="font-figures w-14 text-right text-muted">{d.percentuale.toFixed(1).replace(".", ",")}%</span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-[var(--app-velo)]" aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${d.percentuale}%`, backgroundColor: GRUPPI[d.gruppo].colore }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
