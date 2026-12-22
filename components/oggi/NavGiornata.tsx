"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Navigazione principale su telefono (la tab bar non c'è più): sta sotto il
// titolo delle pagine principali (PageHeader senza "parent") e nella home Oggi.
const VOCI = [
  { href: "/oggi", etichetta: "Oggi" },
  { href: "/spese", etichetta: "Spese" },
  { href: "/investimenti", etichetta: "Investimenti" },
  { href: "/agenda", etichetta: "Agenda" },
  { href: "/alimentazione", etichetta: "Alimentazione" },
  { href: "/allenamenti", etichetta: "Allenamenti" },
  { href: "/oggi/obiettivi", etichetta: "Obiettivi" },
  { href: "/oggi/salute", etichetta: "Salute" },
  { href: "/oggi/diario", etichetta: "Diario" },
  { href: "/oggi/collezione", etichetta: "Collezione" },
  { href: "/altro", etichetta: "Altro" },
];

function attiva(href: string, path: string): boolean {
  if (href === "/oggi") return path === "/oggi";
  return path === href || path.startsWith(`${href}/`);
}

export function NavGiornata() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // La pillola attiva resta in vista anche quando è in fondo alla fila.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && nav.current) nav.current.scrollLeft = el.offsetLeft - 16;
  }, [path]);
  return (
    <nav ref={nav} className={`${s.tema} ${v.nav} md:hidden`} aria-label="Navigazione principale">
      {VOCI.map((x) => (
        <Link prefetch={false} key={x.href} href={x.href} aria-current={attiva(x.href, path) ? "page" : undefined}>
          {x.etichetta}
        </Link>
      ))}
    </nav>
  );
}
