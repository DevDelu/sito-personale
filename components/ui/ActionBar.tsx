"use client";

import { useEffect } from "react";
import { barraAzioni } from "@/lib/feedback/avviso-in-basso";

// Barra d'azione fissa sopra la tab bar, per la selezione multipla in stile
// iOS (es. Gestione movimenti in Spese). Solo mobile: su desktop la
// selezione multipla resta la barra inline esistente sopra la tabella.
export function ActionBar({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    barraAzioni.imposta(true);
    return () => barraAzioni.imposta(false);
  }, []);

  return (
    <div
      className="app-scroll fixed inset-x-0 z-30 flex items-center justify-center gap-2 border-t border-border bg-surface/95 px-4 py-2.5 backdrop-blur-md md:hidden"
      style={{ bottom: "calc(var(--app-tabbar-height) + max(env(safe-area-inset-bottom), 20px))" }}
    >
      {children}
    </div>
  );
}
