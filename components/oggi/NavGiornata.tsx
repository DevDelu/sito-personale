"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Navigazione principale su telefono (la tab bar non c'è più): sta sotto il
// titolo di ogni pagina (PageHeader, sottopagine comprese) e nella home Oggi.
// Ordine (26/12/2026, scelta di Lorenzo): giornata, soldi, corpo, resto. Lo stesso in
// SIDEBAR_SECTIONS (desktop) e nei gruppi di /altro.
const VOCI = [
  { href: "/oggi", etichetta: "Oggi" },
  { href: "/agenda", etichetta: "Agenda" },
  { href: "/spese", etichetta: "Spese" },
  { href: "/investimenti", etichetta: "Investimenti" },
  { href: "/alimentazione", etichetta: "Alimentazione" },
  { href: "/allenamenti", etichetta: "Allenamenti" },
  { href: "/oggi/salute", etichetta: "Salute" },
  { href: "/oggi/diario", etichetta: "Diario" },
  { href: "/oggi/collezione", etichetta: "Collezione" },
  { href: "/altro", etichetta: "Altro" },
];

function attiva(href: string, path: string): boolean {
  if (href === "/oggi") return path === "/oggi";
  // Il dettaglio delle carte si apre dalla Collezione.
  if (href === "/oggi/collezione" && (path === "/carte" || path.startsWith("/carte/"))) return true;
  return path === href || path.startsWith(`${href}/`);
}

export function NavGiornata() {
  const path = usePathname();
  // Impostazioni, Prompt...: si raggiungono da Altro, quindi si accende quella.
  const attuale = VOCI.find((x) => attiva(x.href, path))?.href ?? "/altro";
  const nav = useRef<HTMLElement>(null);
  // La pillola attiva resta in vista anche quando è in fondo alla fila.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && nav.current) nav.current.scrollLeft = el.offsetLeft - 16;
  }, [path]);
  return (
    <nav ref={nav} className={`${s.tema} ${v.nav}`} aria-label="Navigazione principale">
      {VOCI.map((x) => (
        <Link prefetch={false} key={x.href} href={x.href} aria-current={x.href === attuale ? "page" : undefined}>
          {x.etichetta}
        </Link>
      ))}
    </nav>
  );
}
