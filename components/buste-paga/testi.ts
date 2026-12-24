import { nomeMese } from "@/lib/buste-paga/controlli";
import type { Busta } from "@/lib/buste-paga/tipi";

export const chiave = (b: Pick<Busta, "mese" | "tipo">) => `${b.mese}|${b.tipo}`;

export function titoloBusta(b: Pick<Busta, "mese" | "tipo">): string {
  if (b.tipo === "tredicesima") return `Tredicesima ${b.mese.slice(0, 4)}`;
  const nome = nomeMese(b.mese);
  return nome.charAt(0).toUpperCase() + nome.slice(1) + (b.tipo === "aggiuntiva" ? " (aggiuntiva)" : "");
}

export const euro = (n: number, decimali = 0) =>
  `${n.toLocaleString("it-IT", { minimumFractionDigits: decimali, maximumFractionDigits: decimali, useGrouping: "always" })} €`;
export const decimale = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });
export const conta = (n: number, uno: string, tanti: string) => `${decimale(n)} ${n === 1 ? uno : tanti}`;
