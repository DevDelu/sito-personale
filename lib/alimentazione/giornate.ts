// Giornate di Alimentazione: quale giorno si guarda, i periodi del grafico e le
// medie. Funzioni pure (testate), usate dal server e dal browser.
import type { MacroTotali } from "./types";

const GIORNO_MS = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const spostaGiorno = (iso: string, giorni: number) => new Date(ms(iso) + giorni * GIORNO_MS).toISOString().slice(0, 10);

type PastoMinimo = MacroTotali & { data: string; alimento_nome: string };
export type Giornata = MacroTotali & { data: string; registrata: boolean };

// Il giorno chiesto nell'indirizzo; se manca, non esiste o è futuro vale oggi.
export function giornoDaMostrare(richiesto: string | undefined, oggi: string): string {
  if (!richiesto || !/^\d{4}-\d{2}-\d{2}$/.test(richiesto)) return oggi;
  const t = ms(richiesto);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== richiesto) return oggi;
  return richiesto > oggi ? oggi : richiesto;
}

export const indirizzoGiorno = (giorno: string, oggi: string) =>
  giorno === oggi ? "/alimentazione" : `/alimentazione?giorno=${giorno}`;

// Periodo di `giorni` giorni che contiene `giorno`, contando a blocchi da oggi
// all'indietro: spostandosi di un giorno il grafico resta fermo.
export function periodo(giorno: string, oggi: string, giorni: number): { da: string; a: string } {
  const indietro = Math.round((ms(oggi) - ms(giorno)) / GIORNO_MS);
  const a = spostaGiorno(oggi, -Math.floor(indietro / giorni) * giorni);
  return { da: spostaGiorno(a, -(giorni - 1)), a };
}

// Un elemento per ogni giorno del periodo, anche senza pasti.
export function giornate(pasti: PastoMinimo[], da: string, a: string): Giornata[] {
  const per = new Map<string, Giornata>();
  for (let g = da; g <= a; g = spostaGiorno(g, 1)) {
    per.set(g, { data: g, registrata: false, kcal: 0, proteine_g: 0, carboidrati_g: 0, grassi_g: 0 });
  }
  for (const p of pasti) {
    const g = per.get(p.data);
    if (!g) continue;
    g.registrata = true;
    g.kcal += p.kcal;
    g.proteine_g += p.proteine_g;
    g.carboidrati_g += p.carboidrati_g;
    g.grassi_g += p.grassi_g;
  }
  return [...per.values()];
}

// Media al giorno, solo sui giorni con almeno un pasto: quelli dimenticati la
// farebbero sembrare più bassa del vero.
export function mediaGiornate(elenco: Giornata[]): (MacroTotali & { giorni: number }) | null {
  const si = elenco.filter((g) => g.registrata);
  if (si.length === 0) return null;
  const m = (k: keyof MacroTotali) => si.reduce((t, g) => t + g[k], 0) / si.length;
  return { giorni: si.length, kcal: m("kcal"), proteine_g: m("proteine_g"), carboidrati_g: m("carboidrati_g"), grassi_g: m("grassi_g") };
}

// Quanta parte delle calorie viene da ogni macro (4, 4 e 9 kcal al grammo), 0..1.
export function quoteMacro(m: Omit<MacroTotali, "kcal">): { proteine: number; carboidrati: number; grassi: number } {
  const p = m.proteine_g * 4;
  const c = m.carboidrati_g * 4;
  const g = m.grassi_g * 9;
  const t = p + c + g;
  return t > 0 ? { proteine: p / t, carboidrati: c / t, grassi: g / t } : { proteine: 0, carboidrati: 0, grassi: 0 };
}

export type GiornataPassata = { data: string; kcal: number; alimenti: string[] };

// Le giornate con pasti prima di `giorno`, dalla più recente.
export function giornatePassate(pasti: PastoMinimo[], giorno: string, quante: number): GiornataPassata[] {
  const per = new Map<string, GiornataPassata>();
  for (const p of pasti) {
    if (p.data >= giorno) continue;
    const g = per.get(p.data) ?? { data: p.data, kcal: 0, alimenti: [] };
    g.kcal += p.kcal;
    if (!g.alimenti.includes(p.alimento_nome)) g.alimenti.push(p.alimento_nome);
    per.set(p.data, g);
  }
  return [...per.values()].sort((a, b) => b.data.localeCompare(a.data)).slice(0, quante);
}

const lungo = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export function nomeGiorno(giorno: string, oggi: string): string {
  if (giorno === oggi) return "Oggi";
  if (giorno === spostaGiorno(oggi, -1)) return "Ieri";
  return lungo.format(new Date(ms(giorno)));
}

// Il calcolo dell'obiettivo copre solo le kcal: proteine 1,8 g per kg di peso,
// grassi 25% delle kcal, carboidrati il resto.
export function stimaTargetMacro(targetKcal: number, pesoKg: number): MacroTotali {
  const proteine_g = Math.round(pesoKg * 1.8);
  const kcalGrassi = targetKcal * 0.25;
  const grassi_g = Math.round(kcalGrassi / 9);
  const carboidrati_g = Math.max(0, Math.round((targetKcal - proteine_g * 4 - kcalGrassi) / 4));
  return { kcal: targetKcal, proteine_g, carboidrati_g, grassi_g };
}
