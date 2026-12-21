// Budget mensile delle uscite: quanto resta al giorno e se il ritmo del mese
// è sopra o sotto quello previsto. Logica pura, testata in budget.test.ts.

export type RitmoBudget = {
  budget: number;
  speso: number;
  residuo: number;
  giorniRimasti: number;
  perGiorno: number;
  attesoAOggi: number;
  // positivo = speso più del ritmo previsto
  scarto: number;
  quota: number;
};

export function ritmoBudget(budget: number, speso: number, oggi: string): RitmoBudget {
  const [a, m, g] = oggi.split("-").map(Number);
  const giorniMese = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const giorniRimasti = giorniMese - g + 1;
  const residuo = Math.round((budget - speso) * 100) / 100;
  const attesoAOggi = Math.round(((budget * g) / giorniMese) * 100) / 100;
  return {
    budget,
    speso,
    residuo,
    giorniRimasti,
    perGiorno: residuo > 0 ? Math.floor((residuo / giorniRimasti) * 100) / 100 : 0,
    attesoAOggi,
    scarto: Math.round((speso - attesoAOggi) * 100) / 100,
    quota: budget > 0 ? speso / budget : 0,
  };
}
