// Panoramica degli allenamenti (prima pagina di /allenamenti): la settimana con
// fatti e programmati, la serie di settimane attive e i numeri del mese.
// Puro, testato in panoramica.test.ts.

type SessioneMinima = { data: string; durata_min: number | null; sensazione: number | null };
type ImpegnoMinimo = { giorno_settimana: number; titolo: string; orario: string | null; attivo: boolean };

const giorni = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const iso = (g: number) => new Date(g * 86_400_000).toISOString().slice(0, 10);
// 0 = lunedì .. 6 = domenica, come giorno_settimana degli impegni.
export const giornoSettimana = (d: string) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
const lunediDi = (d: string) => iso(giorni(d) - giornoSettimana(d));

export function settimana(oggi: string, sessioni: SessioneMinima[], impegni: ImpegnoMinimo[]) {
  const lun = giorni(lunediDi(oggi));
  const fatte = new Set(sessioni.map((s) => s.data));
  return Array.from({ length: 7 }, (_, i) => {
    const data = iso(lun + i);
    const programmati = impegni.filter((x) => x.attivo && x.giorno_settimana === i);
    return { data, lettera: "LMMGVSD"[i], fatto: fatte.has(data), programmato: programmati.length > 0, oggi: data === oggi, futuro: data > oggi };
  });
}

// Settimane di fila (fino a questa, o alla scorsa se questa è ancora vuota) con almeno una sessione.
export function serieSettimane(sessioni: SessioneMinima[], oggi: string): number {
  const conSessioni = new Set(sessioni.map((s) => lunediDi(s.data)));
  let lun = lunediDi(oggi);
  if (!conSessioni.has(lun)) lun = iso(giorni(lun) - 7);
  let n = 0;
  while (conSessioni.has(lun)) {
    n++;
    lun = iso(giorni(lun) - 7);
  }
  return n;
}

export function numeriMese(sessioni: SessioneMinima[], oggi: string) {
  const mese = sessioni.filter((s) => s.data.slice(0, 7) === oggi.slice(0, 7));
  const minuti = mese.reduce((t, s) => t + (s.durata_min ?? 0), 0);
  const sens = mese.map((s) => s.sensazione).filter((x): x is number => typeof x === "number");
  return {
    sessioni: mese.length,
    minuti,
    sensazioneMedia: sens.length ? Math.round((sens.reduce((a, b) => a + b, 0) / sens.length) * 10) / 10 : null,
  };
}

// Impegno di oggi (il primo per orario), se c'è.
export function impegnoDiOggi(oggi: string, impegni: ImpegnoMinimo[]) {
  const g = giornoSettimana(oggi);
  return impegni.filter((x) => x.attivo && x.giorno_settimana === g).sort((a, b) => (a.orario ?? "").localeCompare(b.orario ?? ""))[0] ?? null;
}
