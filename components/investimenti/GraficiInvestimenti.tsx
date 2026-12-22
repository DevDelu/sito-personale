"use client";

import dynamic from "next/dynamic";

// recharts (~110 KB compressi) arriva dopo il resto della pagina, con lo spazio già riservato.
// L'import dinamico deve stare in un componente client: fatto da un Server Component
// il codice finisce comunque nel primo caricamento.
export const GraficiInvestimenti = dynamic(() => import("./ChartsSection").then((m) => m.ChartsSection), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2" role="status" aria-label="Carico i grafici">
      <div className="card h-80 animate-pulse" />
      <div className="card h-80 animate-pulse" />
    </div>
  ),
});
