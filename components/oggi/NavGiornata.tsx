"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Sezioni della home Oggi, come le pillole del prototipo life planner.
const VOCI = [
  { href: "/oggi", etichetta: "Oggi" },
  { href: "/spese", etichetta: "Spese" },
  { href: "/investimenti", etichetta: "Investimenti" },
  { href: "/oggi/obiettivi", etichetta: "Obiettivi" },
  { href: "/oggi/salute", etichetta: "Salute" },
  { href: "/oggi/collezione", etichetta: "Collezione" },
  { href: "/oggi/diario", etichetta: "Diario" },
];

export function NavGiornata() {
  const path = usePathname();
  return (
    <nav className={`${s.tema} ${v.nav}`} aria-label="Sezioni della giornata">
      {VOCI.map((x) => (
        <Link key={x.href} prefetch={false} href={x.href} aria-current={path === x.href ? "page" : undefined}>
          {x.etichetta}
        </Link>
      ))}
    </nav>
  );
}
