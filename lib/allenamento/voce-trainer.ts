// La voce del trainer: sintesi vocale di sistema, spenta finché Lorenzo non la accende
// (può abbassare la musica). Preferenza sul telefono, come countdown-prefs.ts.
const CHIAVE = "radar.workout.voce";
let cache: boolean | null = null;
const ascoltatori = new Set<() => void>();

export const vocePossibile = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function voceAccesa(): boolean {
  if (cache === null) {
    try {
      cache = window.localStorage.getItem(CHIAVE) === "on";
    } catch {
      cache = false;
    }
  }
  return cache;
}
export const voceAccesaServer = () => false;

export function impostaVoce(accesa: boolean): void {
  cache = accesa;
  try {
    window.localStorage.setItem(CHIAVE, accesa ? "on" : "off");
  } catch {
    // vale finché la pagina resta aperta
  }
  if (!accesa) zitto();
  ascoltatori.forEach((f) => f());
}

export function seguiVoce(f: () => void): () => void {
  ascoltatori.add(f);
  return () => ascoltatori.delete(f);
}

export function parla(testo: string, piano = false): void {
  if (!vocePossibile() || !voceAccesa()) return;
  window.speechSynthesis.cancel();
  const frase = new SpeechSynthesisUtterance(testo);
  frase.lang = "it-IT";
  const voce = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("it"));
  if (voce) frase.voice = voce;
  frase.rate = piano ? 0.88 : 1;
  window.speechSynthesis.speak(frase);
}

export function zitto(): void {
  if (vocePossibile()) window.speechSynthesis.cancel();
}
