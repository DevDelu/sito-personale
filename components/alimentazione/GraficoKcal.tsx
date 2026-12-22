"use client";

import dynamic from "next/dynamic";

// Come GraficiInvestimenti: recharts dopo il resto della pagina, a spazio riservato.
export const GraficoKcal = dynamic(() => import("./WeeklyTrendChart").then((m) => m.WeeklyTrendChart), {
  ssr: false,
  loading: () => <div className="card h-64 w-full animate-pulse" role="status" aria-label="Carico il grafico" />,
});
