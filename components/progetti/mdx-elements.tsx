"use client";

import { m, useReducedMotion, type Variants } from "motion/react";
import Image from "next/image";
import { Maximize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const variants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

// "hidden" uguale a quello sopra: è nello style dell'HTML del server (vedi reveal.tsx).
const variantsReduced: Variants = {
  hidden: variants.hidden,
  visible: { opacity: 1, y: 0, transition: { duration: 0 } },
};

function useSectionVariants() {
  const reduceMotion = useReducedMotion();
  return reduceMotion ? variantsReduced : variants;
}

/** h2/p/ul del corpo MDX: ognuno entra da solo in whileInView, così
 * l'effetto vale anche per case study lunghi. Il colore alternato del
 * bordo sinistro degli h2 è gestito via CSS (nth-of-type) dal wrapper
 * in CaseStudyLayout, non da uno stato JS mutato durante il render.
 * Si accetta solo `children` (non si spreadano le props DOM grezze):
 * i tipi degli event handler HTML e quelli di motion sono incompatibili. */
export function MdxH2({ children }: { children?: ReactNode }) {
  const variants = useSectionVariants();

  return (
    <m.h2
      className="font-display mt-12 mb-4 border-l-[3px] border-solid pl-4 text-2xl font-medium italic text-foreground"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={variants}
    >
      {children}
    </m.h2>
  );
}

export function MdxP({ children }: { children?: ReactNode }) {
  const variants = useSectionVariants();

  return (
    <m.p
      className="mb-4 text-[15px] leading-[1.75] text-muted"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={variants}
    >
      {children}
    </m.p>
  );
}

export function MdxUl({ children }: { children?: ReactNode }) {
  const variants = useSectionVariants();

  return (
    <m.ul
      className="mb-4 list-disc space-y-2 pl-5 text-[15px] leading-[1.75] text-muted"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={variants}
    >
      {children}
    </m.ul>
  );
}

/** Immagine nel corpo MDX, generata dalla sintassi standard `![alt](src "caption")`.
 * Altezza fissa + object-contain invece di `fill`/aspect noto: le immagini vengono
 * da fonti eterogenee (screenshot, sketch, grafici) con rapporti d'aspetto diversi
 * e nessuna width/height esplicita arriva dal markdown. */
export function MdxImg({ src, alt, title }: { src?: string; alt?: string; title?: string }) {
  const variants = useSectionVariants();
  const t = useTranslations("CaseStudy");

  if (!src) return null;

  return (
    <m.figure
      className="mb-6"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={variants}
    >
      {/* Grafici e flussi su telefono sono illeggibili in piccolo: un tocco apre il file originale. */}
      <a
        href={src}
        target="_blank"
        rel="noopener"
        aria-label={t("openImage", { alt: alt || title || "" })}
        className="relative block h-48 w-full overflow-hidden rounded-md border border-border bg-surface-hover sm:h-72 md:h-80"
      >
        <Image
          src={src}
          alt={alt ?? ""}
          fill
          sizes="(min-width: 768px) 640px, 100vw"
          className="object-contain p-4"
        />
        <span className="absolute right-2 bottom-2 rounded-md border border-border bg-surface p-1.5 text-foreground">
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </span>
      </a>
      {title ? <figcaption className="mt-2 text-center text-xs text-muted">{title}</figcaption> : null}
    </m.figure>
  );
}
