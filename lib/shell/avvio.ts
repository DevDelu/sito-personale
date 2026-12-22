// L'app installata (PWA) si apre sempre sulla home Oggi: iOS a volte riapre
// l'ultima pagina vista o la pagina da cui Radar è stato aggiunto alla Home.
// Puro e testato in avvio.test.ts.

export const HOME = "/oggi";
// Tornando sull'app dopo almeno questo tempo in background, si riparte dalla home.
export const ASSENZA_PER_RIPARTIRE_MS = 30 * 60 * 1000;
// Le notifiche aprono la loro pagina: il service worker aggiunge questo segno.
export const SEGNO_NOTIFICA = "#da-notifica";

export function vaiAllaHome(p: {
  installata: boolean;
  path: string;
  hash: string;
  motivo: "apertura" | "ritorno";
  assenteDaMs?: number;
}): boolean {
  if (!p.installata) return false;
  if (p.path === HOME) return false;
  if (p.hash === SEGNO_NOTIFICA) return false;
  // Una sessione di allenamento in corso non si interrompe mai.
  if (p.path.startsWith("/allenamenti/sessione")) return false;
  if (p.motivo === "ritorno") return (p.assenteDaMs ?? 0) >= ASSENZA_PER_RIPARTIRE_MS;
  return true;
}
