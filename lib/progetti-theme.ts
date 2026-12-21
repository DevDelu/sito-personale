import type { ProjectAccentColors } from "@/types/project";

// Fallback quando un progetto non definisce accentColors: l'ambra del
// design system generale, riusata sui tre slot (primary/secondary/tertiary).
export const DEFAULT_ACCENT: ProjectAccentColors = {
  primary: "#c25a1e",
  secondary: "#c25a1e",
  tertiary: "#c25a1e",
};

export function getAccentColors(accent?: ProjectAccentColors): ProjectAccentColors {
  return accent ?? DEFAULT_ACCENT;
}

/** Quota di accento nel testo colorato dei casi studio; il resto è il colore del testo. */
export const QUOTA_ACCENTO_TESTO = 60;

/** Colore per il TESTO in tinta con il progetto: l'accento puro su sfondo crema non si
 * legge (fino a 2,6:1). Il mix con `--foreground` scurisce in chiaro e schiarisce in
 * scuro. Bordi e decorazioni usano l'accento puro. */
export function coloreTesto(accento: string): string {
  return `color-mix(in srgb, ${accento} ${QUOTA_ACCENTO_TESTO}%, var(--foreground))`;
}
