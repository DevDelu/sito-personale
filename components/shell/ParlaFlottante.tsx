"use client";

import { usePathname } from "next/navigation";
import { AudioLines } from "lucide-react";
import { apriAssistente } from "@/lib/assistente/bus";
import { inSessioneAllenamento } from "@/lib/feedback/regole-suggerimento";

// Pulsante rotondo in basso a destra (solo telefono) che apre l'assistente a
// voce sopra la pagina corrente. Ha preso il posto della tab bar (dic 2026):
// la navigazione passa dalle pillole in alto (NavGiornata nel PageHeader).
// apriAssistente() va chiamata nel tap: su iOS sblocca audio e sintesi vocale.
export function ParlaFlottante() {
  const pathname = usePathname();
  if (inSessioneAllenamento(pathname)) return null;
  return (
    <button
      type="button"
      onClick={() => apriAssistente({ pagina: pathname })}
      aria-label="Parla con Radar"
      className="app-static fixed right-4 z-30 flex h-[60px] w-[60px] items-center justify-center rounded-full text-white shadow-[0_10px_30px_-8px_rgba(58,111,240,0.7)] transition-transform duration-150 active:scale-90 md:hidden"
      style={{
        bottom: "max(env(safe-area-inset-bottom), 20px)",
        background: "conic-gradient(from 200deg, #3a6ff0, #7a5cf0, #ec5a6a, #f2b33d, #1fa67a, #3a6ff0)",
      }}
    >
      <span className="flex h-[48px] w-[48px] items-center justify-center rounded-full bg-[#14162b]/85">
        <AudioLines className="h-6 w-6" strokeWidth={2.25} />
      </span>
    </button>
  );
}
