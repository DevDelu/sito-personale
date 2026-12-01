// L'ora di inizio resta sul telefono: se iOS ricarica la pagina a metà
// allenamento, la durata non riparte da zero e non va persa. Oltre il tetto è
// una sessione ripresa un'altra volta, e l'ora vecchia non vale più.
export const ETA_MASSIMA_MS = 6 * 60 * 60 * 1000;

type Magazzino = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const chiave = (sessioneId: string) => `radar:inizio-sessione:${sessioneId}`;

export function leggiInizio(sessioneId: string, magazzino: () => Magazzino, adesso = Date.now()): number | null {
  try {
    const v = Number(magazzino().getItem(chiave(sessioneId)));
    return v > 0 && v <= adesso && adesso - v <= ETA_MASSIMA_MS ? v : null;
  } catch {
    return null;
  }
}

// Restituisce l'inizio da usare: quello già salvato se è ancora valido e se è
// una ripresa (almeno una serie fatta). Senza serie l'orologio riparte: una
// sessione avviata, lasciata e ripresa dopo non conta il tempo passato fuori.
export function segnaInizio(
  sessioneId: string,
  magazzino: () => Magazzino,
  ripresa: boolean,
  adesso = Date.now()
): number {
  const gia = ripresa ? leggiInizio(sessioneId, magazzino, adesso) : null;
  if (gia) return gia;
  try {
    magazzino().setItem(chiave(sessioneId), String(adesso));
  } catch {
    // senza memoria la durata vale finché la pagina resta aperta
  }
  return adesso;
}

// Dopo un salvataggio riuscito: tornando sulla pagina, il vecchio inizio
// riscriverebbe la durata con anche il tempo passato nel frattempo.
export function dimenticaInizio(sessioneId: string, magazzino: () => Magazzino): void {
  try {
    magazzino().removeItem(chiave(sessioneId));
  } catch {
    // niente da cancellare
  }
}
