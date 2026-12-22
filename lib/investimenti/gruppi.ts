import type { TipoAsset } from "./types.ts";

// Gruppi dei grafici del portafoglio (ciambella e andamento): un solo posto, così
// non si contraddicono. Gli indici restano con gli ETF.
export type GruppoPortafoglio = "azioni" | "etf" | "etc" | "crypto";

export const GRUPPI: Record<GruppoPortafoglio, { label: string; colore: string }> = {
  azioni: { label: "Azioni", colore: "var(--invest-pie-azioni)" },
  etf: { label: "ETF", colore: "var(--invest-pie-etf)" },
  etc: { label: "ETC", colore: "var(--invest-pie-etc)" },
  crypto: { label: "Crypto", colore: "var(--invest-pie-crypto)" },
};

export function gruppoPortafoglio(tipo: TipoAsset): GruppoPortafoglio {
  if (tipo === "stock") return "azioni";
  if (tipo === "crypto" || tipo === "etc") return tipo;
  return "etf";
}
