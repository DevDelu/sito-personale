"use client";

import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

// Wrapper client minimo: la card "pop" quando la sezione entra nel
// viewport (arrivando scrollando), non solo al caricamento della pagina —
// deve sentirsi come un invito che si "lancia" incontro a chi legge, non
// un'altra sezione statica. Il contenuto (server + client misti: teaser
// testuale, top 5 da Supabase, CTA) resta un children passato dal
// QuizSection server component, come da pattern Next.js per i client
// wrapper "puri" (nessun import diretto di Server Component qui dentro).
export function QuizSectionReveal({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className="relative rounded-2xl border-2 border-accent/25 bg-surface p-6 shadow-lg sm:p-10"
      // initial/whileInView non dipendono da "Riduci movimento": devono dare lo
      // stesso HTML del server. Cambia solo la durata, che diventa nulla.
      initial={{ opacity: 0, scale: 0.92, y: 28 }}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 20 }}
    >
      {children}
    </m.div>
  );
}
