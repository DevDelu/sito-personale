"use client";

import { m, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

// Lo stato "hidden" deve essere uguale nelle due varianti: finisce nello style
// dell'HTML del server, che non conosce "Riduci movimento". Se differisce,
// React non allinea l'attributo e l'elemento resta spostato.
const itemVariantsReduced: Variants = {
  hidden: itemVariants.hidden,
  visible: { opacity: 1, y: 0, transition: { duration: 0 } },
};

/** Contenitore del momento orchestrato: i figli (RevealItem) entrano in
 * stagger al mount, seguendo lo stato "visible" del genitore. */
export function RevealGroup({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.07 } },
      }}
    >
      {children}
    </m.div>
  );
}

/** Un elemento animato. Dentro a RevealGroup eredita lo stagger dal
 * genitore; con inView entra da solo quando raggiunge il viewport
 * (usato per le sezioni più in basso nei case study lunghi). */
export function RevealItem({
  children,
  className,
  inView = false,
}: {
  children: ReactNode;
  className?: string;
  inView?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const variants = reduceMotion ? itemVariantsReduced : itemVariants;

  if (inView) {
    return (
      <m.div
        className={className}
        variants={variants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
      >
        {children}
      </m.div>
    );
  }

  return (
    <m.div className={className} variants={variants}>
      {children}
    </m.div>
  );
}
