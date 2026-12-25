import type { Busta, Voce } from "./tipi.ts";

// Cosa vuol dire ogni riga del cedolino, in parole semplici, e in quale gruppo va.

export type Gruppo = "stipendio" | "extra" | "contributi" | "irpef" | "addizionali" | "rimborsi" | "arrotondamenti" | "fuori" | "calcolo";

export const NOME_GRUPPO: Record<Gruppo, string> = {
  stipendio: "Stipendio",
  extra: "Extra",
  rimborsi: "Rimborsi",
  contributi: "Contributi",
  irpef: "IRPEF",
  addizionali: "Regione e Comune",
  arrotondamenti: "Arrotondamenti",
  fuori: "Fuori dal netto",
  calcolo: "Come si arriva all'IRPEF",
};

const SPIEGAZIONI: Record<string, [Gruppo, string]> = {
  Z00010: ["stipendio", "Lo stipendio di questo mese, pagato in anticipo prima di conoscere le presenze."],
  Z00015: ["stipendio", "Toglie l'anticipo del mese scorso, che qui sotto viene ricalcolato sulle presenze vere."],
  Z00016: ["stipendio", "Toglie la festività anticipata il mese scorso."],
  Z00019: ["stipendio", "Una festività che cade di domenica: si paga in più, qui in anticipo."],
  Z00026: ["stipendio", "Una seconda festività di domenica, pagata in anticipo."],
  Z00020: ["stipendio", "I giorni lavorati il mese scorso."],
  Z00021: ["stipendio", "Restituisce i giorni tolti in anticipo per assunzione a mese iniziato."],
  Z00251: ["stipendio", "I giorni di ferie del mese scorso, pagati come lavorati."],
  Z00259: ["stipendio", "Le ore di permesso del mese scorso, pagate come lavorate."],
  Z01139: ["stipendio", "Una festività caduta di domenica il mese scorso: si paga in più."],
  Z02000: ["stipendio", "Giorni prima dell'assunzione, che non si pagano."],
  Z02002: ["stipendio", "Giorni prima dell'assunzione, che non si pagano."],
  Z05031: ["stipendio", "La parte di malattia pagata dall'INPS."],
  ZP0001: ["stipendio", "La parte di malattia che aggiunge l'azienda."],
  ZP0030: ["stipendio", "Correzione tecnica: sulla malattia INPS non si pagano contributi."],
  Z50000: ["stipendio", "La tredicesima. Non ha detrazioni, per questo il netto è più basso del solito."],
  Z40125: ["extra", "Ore di straordinario, pagate il 25% in più."],
  "000843": ["extra", "Un bonus dell'azienda. Ci paghi contributi e tasse."],
  "004013": ["rimborsi", "Rimborso delle bollette come fringe benefit, senza tasse entro la soglia dell'anno."],
  "000152": ["rimborsi", "Spese di lavoro che ti restituiscono, senza tasse."],
  "001040": ["fuori", "I buoni pasto caricati sulla tessera."],
  Z52201: ["fuori", "Credito welfare dell'azienda: si usa sul portale, non arriva in banca."],
  Z31270: ["fuori", "La sanità integrativa Metasalute, pagata dall'azienda per te."],
  ZP0101: ["fuori", "Quante festività ci sono state il mese scorso."],
  ZP0380: ["fuori", "Recupera la tassa agevolata al 5% sugli aumenti dei mesi scorsi."],
  ZP9960: ["arrotondamenti", "Recupera i centesimi arrotondati il mese scorso."],
  Z00000: ["contributi", "I contributi per la pensione."],
  Z00055: ["contributi", "Il fondo che paga in caso di riduzione dell'orario."],
  Z00087: ["contributi", "La cassa integrazione straordinaria."],
  F02000: ["calcolo", "La parte di stipendio su cui si calcola l'IRPEF, tolti i contributi."],
  F02010: ["calcolo", "L'IRPEF prima degli sconti."],
  F02500: ["calcolo", "Lo sconto sull'IRPEF che spetta a chi è dipendente."],
  F02801: ["calcolo", "Lo sconto in più del taglio del cuneo fiscale."],
  F02703: ["irpef", "Il bonus del taglio del cuneo fiscale, senza tasse."],
  F03020: ["irpef", "L'IRPEF che paghi davvero: quella lorda meno gli sconti."],
  F03320: ["calcolo", "La parte di aumento da rinnovo del contratto, tassata solo al 5%."],
  F03325: ["irpef", "La tassa del 5% sull'aumento da rinnovo del contratto."],
  F06000: ["calcolo", "La tredicesima su cui si calcola l'IRPEF."],
  F06010: ["calcolo", "L'IRPEF sulla tredicesima."],
  F06020: ["irpef", "L'IRPEF trattenuta sulla tredicesima, senza sconti."],
  F08993: ["calcolo", "Il reddito di tutto l'anno, usato per il conguaglio."],
  F09000: ["calcolo", "Lo sconto da dipendente ricalcolato su tutto l'anno."],
  F09089: ["irpef", "Il bonus del cuneo fiscale ricalcolato su tutto l'anno."],
  F09100: ["irpef", "Il conguaglio: la differenza tra l'IRPEF dell'anno e quella già pagata."],
  F09110: ["addizionali", "La tassa della Regione sul reddito dell'anno scorso, a rate."],
  F09130: ["addizionali", "La tassa del Comune sul reddito dell'anno scorso, a rate."],
  F09140: ["addizionali", "L'acconto della tassa del Comune per quest'anno, a rate."],
};

export function gruppoVoce(v: Voce): Gruppo {
  if (v.figurativa) return "fuori";
  const noto = SPIEGAZIONI[v.codice];
  if (noto) return noto[0];
  if (v.trattenuta === null && v.competenza === null) return "calcolo";
  if (v.unita === "%") return "contributi";
  if (v.codice.startsWith("F")) return "irpef";
  return "extra";
}

// null = codice mai visto: la pagina lo segnala invece di inventare una spiegazione.
export function spiegaVoce(v: Voce): string | null {
  return SPIEGAZIONI[v.codice]?.[1] ?? null;
}

const IN_NETTO: Gruppo[] = ["stipendio", "extra", "rimborsi", "contributi", "irpef", "addizionali", "arrotondamenti"];

// Da cosa è fatto il netto: la somma dei gruppi è esattamente il netto.
export function composizione(b: Busta): { gruppo: Gruppo; importo: number }[] {
  const somme = new Map<Gruppo, number>();
  for (const v of b.voci) {
    const g = gruppoVoce(v);
    if (!IN_NETTO.includes(g)) continue;
    somme.set(g, (somme.get(g) ?? 0) + (v.competenza ?? 0) - (v.trattenuta ?? 0));
  }
  somme.set("arrotondamenti", (somme.get("arrotondamenti") ?? 0) + b.arrotondamento);
  return IN_NETTO.filter((g) => somme.has(g)).map((g) => ({ gruppo: g, importo: Math.round(somme.get(g)! * 100) / 100 }));
}

// Perché il netto è cambiato: differenze per gruppo, le più grandi prima.
export function differenze(prima: Busta, dopo: Busta): { gruppo: Gruppo; importo: number }[] {
  const a = new Map(composizione(prima).map((x) => [x.gruppo, x.importo]));
  const d = new Map(composizione(dopo).map((x) => [x.gruppo, x.importo]));
  return IN_NETTO.map((g) => ({ gruppo: g, importo: Math.round(((d.get(g) ?? 0) - (a.get(g) ?? 0)) * 100) / 100 }))
    .filter((x) => Math.abs(x.importo) >= 1)
    .sort((x, y) => Math.abs(y.importo) - Math.abs(x.importo));
}
