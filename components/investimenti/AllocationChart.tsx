"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/investimenti/format";
import type { Posizione } from "@/lib/investimenti/types";

type Gruppo = "crypto" | "etf" | "etc";

const GRUPPO_LABEL: Record<Gruppo, string> = { crypto: "Crypto", etf: "ETF", etc: "ETC" };
const GRUPPO_COLOR_VAR: Record<Gruppo, string> = {
  crypto: "--invest-pie-crypto",
  etf: "--invest-pie-etf",
  etc: "--invest-pie-etc",
};

type Fetta = { gruppo: Gruppo; nome: string; totale: number; percentuale: number };

// 3 categorie in questo grafico: ETF ed ETC (es. oro fisico) separati da
// quando 'etc' esiste come tipo asset a sé, crypto a parte. Le azioni/indici
// restano dentro "etf" come raggruppamento generico — la suddivisione per
// singolo tipo/asset resta nella tabella Posizioni.
function allocationByGruppo(posizioni: Posizione[]): Fetta[] {
  const totals = new Map<Gruppo, number>();
  for (const p of posizioni) {
    const gruppo: Gruppo =
      p.asset.tipo === "crypto" ? "crypto" : p.asset.tipo === "etc" ? "etc" : "etf";
    const valore = p.valoreAttuale ?? p.costoTotaleCarico;
    totals.set(gruppo, (totals.get(gruppo) ?? 0) + valore);
  }
  const totaleComplessivo = [...totals.values()].reduce((s, v) => s + v, 0);
  return [...totals.entries()]
    .map(([gruppo, totale]) => ({
      gruppo,
      nome: GRUPPO_LABEL[gruppo],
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

  const totaleValore = data.reduce((s, d) => s + d.totale, 0);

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
                <Cell key={entry.gruppo} fill={`var(${GRUPPO_COLOR_VAR[entry.gruppo]})`} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="importo text-[26px] leading-none" style={{ fontFamily: "var(--app-serif)" }}>
            {formatCurrency(totaleValore)}
          </span>
          <span className="mt-1 text-[12px] text-muted">Valore attuale</span>
        </div>
      </div>
      {/* Nome, quota e valore per ogni tipo, con la barra per confrontarli a colpo d'occhio. */}
      <ul className="flex flex-col gap-3" aria-label="Allocazione per tipo">
        {data.map((d) => (
          <li key={d.gruppo} className="flex flex-col gap-1.5 text-sm">
            <span className="flex items-baseline gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: `var(${GRUPPO_COLOR_VAR[d.gruppo]})` }} aria-hidden="true" />
              <span className="font-medium">{d.nome}</span>
              <span className="importo font-figures ml-auto">{formatCurrency(d.totale)}</span>
              <span className="font-figures w-14 text-right text-muted">{d.percentuale.toFixed(1).replace(".", ",")}%</span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-[var(--app-velo)]" aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${d.percentuale}%`, backgroundColor: `var(${GRUPPO_COLOR_VAR[d.gruppo]})` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
