"use client";

import { useIsDark } from "@/lib/use-is-dark";
import { syncThemeColorMeta } from "@/lib/theme-color";

// Le etichette arrivano da fuori perché il pulsante serve anche all'area
// privata, che non è tradotta: lì vale l'italiano.
export function ThemeToggle({
  etichette = { chiaro: "Attiva tema chiaro", scuro: "Attiva tema scuro" },
}: {
  etichette?: { chiaro: string; scuro: string };
}) {
  const isDark = useIsDark();

  return (
    <button
      type="button"
      onClick={() => {
        const next = isDark ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
        // Tiene sincronizzata l'area di sistema (notch/status bar) col tema
        // scelto manualmente: legge lo sfondo realmente applicato, quindi
        // segue anche .site-public sul sito pubblico. Il ritardo aspetta la
        // fine della transizione CSS su background-color (150ms, vedi
        // app/globals.css) per non leggere un colore a metà interpolazione.
        setTimeout(syncThemeColorMeta, 160);
      }}
      aria-label={isDark ? etichette.chiaro : etichette.scuro}
      className="group flex h-[44px] w-[44px] items-center justify-center rounded-full border border-border text-foreground transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-hover hover:shadow-sm active:scale-90 sm:h-9 sm:w-9"
    >
      {isDark ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-4 w-4 animate-pop-in transition-transform duration-300 group-hover:rotate-45"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-4 w-4 animate-pop-in transition-transform duration-300 group-hover:-rotate-12"
        >
          <path d="M20.354 15.354A9 9 0 1 1 8.646 3.646 9.003 9.003 0 0 0 20.354 15.354Z" />
        </svg>
      )}
    </button>
  );
}
