"use client";

import Link from "next/link";
import { NavGiornata } from "@/components/oggi/NavGiornata";
import { ChevronLeft } from "lucide-react";

// Testata della pagina: scorre via col contenuto e niente resta fermo in alto
// (scelta di Lorenzo, 23/12/2026: la barra fissa si vedeva scorrendo). Altezza
// sempre uguale, senza titoli che si riducono con lo scroll. Solo mobile
// (md:hidden): desktop resta il layout esistente con h1 semplice nella
// pagina.
export function PageHeader({
  title,
  parent,
  action,
}: {
  title: string;
  parent?: { href: string; label: string };
  action?: React.ReactNode;
}) {
  return (
    // .app-page-header è solo un marcatore: la regola CSS scoped
    // (.app-page-content:has(.app-page-header), app/globals.css) azzera il
    // padding-top per la safe-area già applicato dal contenuto della
    // pagina, perché questo componente applica la propria safe-area qui
    // sotto. Un'unica regola dichiarativa invece di calc() da tenere
    // sincronizzati in due file.
    <div className="app-page-header -mx-4 md:hidden">
      <div className="px-4 pt-[env(safe-area-inset-top)]">
        <div className="flex h-12 items-center justify-between">
          {parent ? (
            <Link
              prefetch={false}
              href={parent.href}
              className="app-static -ml-2 flex min-h-11 items-center gap-0.5 px-2 py-2 text-[17px] font-medium text-accent active:opacity-60"
            >
              <ChevronLeft className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              <span className="max-w-[9rem] truncate">{parent.label}</span>
            </Link>
          ) : (
            <span className="app-static app-nome">Radar</span>
          )}
          <div className="flex items-center gap-2">{action}</div>
        </div>
      </div>
      {/* Titolo grande in serif, come la home Oggi. */}
      <h1
        className="app-static px-4 pt-1 text-[34px] leading-[1.05] tracking-[-0.01em]"
        style={{ fontFamily: "var(--app-serif)", fontWeight: 400 }}
      >
        {title}
      </h1>
      {/* Le pillole di navigazione ci sono sempre, anche nelle sottopagine (Gestione,
          Importa...): la tab bar non c'è più e Lorenzo cambia sezione da qui. */}
      <div className="px-4 pt-3">
        <NavGiornata />
      </div>
    </div>
  );
}
