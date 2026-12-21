"use client";

import Link from "next/link";
import { NavGiornata } from "@/components/oggi/NavGiornata";
import { ChevronLeft } from "lucide-react";

// Barra di navigazione compatta sticky, sempre visibile (non più il pattern
// "large title" che cresce/si riduce con lo scroll: dopo tre giri di bug
// legati proprio a quella doppia altezza — titolo grande + barra separata —
// una sola barra è più robusta e occupa meno spazio). Solo mobile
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
      <div className="sticky top-0 z-20 bg-background/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md">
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
            <span className="app-static text-[17px] font-bold">Radar</span>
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
      {/* Pagine principali: sotto il titolo le pillole di navigazione (la tab bar non c'è più). */}
      {!parent && (
        <div className="px-4 pt-3">
          <NavGiornata />
        </div>
      )}
    </div>
  );
}
