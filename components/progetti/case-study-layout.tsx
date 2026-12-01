import Image from "next/image";
import { MDXRemote } from "next-mdx-remote/rsc";
import { isValidElement, type CSSProperties, type ReactNode } from "react";
import type { Project } from "@/types/project";
import { coloreTesto, getAccentColors } from "@/lib/progetti-theme";
import { RevealGroup, RevealItem } from "@/components/progetti/reveal";
import { StatNumber } from "@/components/progetti/stat-number";
import { MdxH2, MdxImg, MdxP, MdxUl } from "@/components/progetti/mdx-elements";
import { Link } from "@/i18n/navigation";
import { ShareButton } from "@/components/progetti/share-button";

// Il markdown avvolge in un paragrafo anche un'immagine da sola, ma MdxImg
// rende un <figure>: dentro un <p> è HTML non valido, il browser lo spezza e
// React va in errore di idratazione (#418). In quel caso niente paragrafo.
function MdxParagrafo({ children }: { children?: ReactNode }) {
  if (isValidElement(children) && children.type === MdxImg) return children;
  return <MdxP>{children}</MdxP>;
}

const mdxComponents = { h2: MdxH2, p: MdxParagrafo, ul: MdxUl, img: MdxImg };

export function CaseStudyLayout({
  project,
  categoryLabel,
  backLinkLabel,
  contactLabel,
  allProjectsLabel,
}: {
  project: Project;
  categoryLabel: string;
  backLinkLabel: string;
  contactLabel: string;
  allProjectsLabel: string;
}) {
  const accent = getAccentColors(project.accentColors);

  return (
    <article className="mx-auto max-w-5xl px-6 py-16">
      <RevealGroup className="flex flex-col">
        <RevealItem>
          <Link
            prefetch={false}
            href="/"
            className="inline-flex min-h-11 items-center font-mono text-sm text-muted transition-colors hover:text-foreground"
          >
            ← {backLinkLabel}
          </Link>
        </RevealItem>

        <RevealItem className="mt-8">
          <span className="font-mono text-xs uppercase tracking-wide" style={{ color: coloreTesto(accent.primary) }}>
            {categoryLabel} · {project.year}
          </span>
        </RevealItem>

        <RevealItem className="mt-3">
          <h1 className="font-display text-3xl font-medium italic text-foreground sm:text-4xl">{project.title}</h1>
        </RevealItem>

        <RevealItem className="mt-4">
          <p className="text-base leading-relaxed text-muted">{project.summary}</p>
        </RevealItem>

        <RevealItem className="mt-4">
          <ShareButton title={project.title} color={accent.primary} />
        </RevealItem>

        {project.cover ? (
          <RevealItem className="mt-8">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-surface-hover">
              <Image src={project.cover} alt={project.title} fill sizes="100vw" className="object-cover" unoptimized={project.cover.endsWith(".svg")} />
            </div>
          </RevealItem>
        ) : null}

        {project.stats && project.stats.length > 0 ? (
          <RevealItem className="mt-10 grid grid-cols-3 gap-3 border-y border-border py-6 sm:gap-6">
            {project.stats.map((stat, index) => {
              const colors = [accent.primary, accent.secondary, accent.tertiary];
              return (
                <div key={stat.label} className="flex flex-col gap-1">
                  <span
                    className="font-display text-3xl font-medium"
                    style={{ color: coloreTesto(colors[index % colors.length]) }}
                  >
                    <StatNumber value={stat.value} suffix={stat.suffix} />
                  </span>
                  <span className="font-sans text-xs text-muted">{stat.label}</span>
                </div>
              );
            })}
          </RevealItem>
        ) : null}
      </RevealGroup>

      <div
        className="mt-4 [&_h2:nth-of-type(even)]:[border-left-color:var(--accent-tertiary)] [&_h2:nth-of-type(odd)]:[border-left-color:var(--accent-primary)]"
        style={
          {
            "--accent-primary": accent.primary,
            "--accent-tertiary": accent.tertiary,
          } as CSSProperties
        }
      >
        <MDXRemote source={project.content} components={mdxComponents} />
      </div>

      {project.links && project.links.length > 0 ? (
        <div className="mt-12 flex flex-wrap gap-4 border-t border-border pt-8">
          {project.links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 font-mono text-sm transition-transform duration-150 ease-out hover:-translate-y-0.5"
              style={{ borderColor: accent.primary, color: coloreTesto(accent.primary) }}
            >
              {link.label} →
            </a>
          ))}
        </div>
      ) : null}

      {/* Chi arriva in fondo deve poter proseguire senza risalire tutta la pagina. */}
      <nav className="mt-12 flex flex-wrap gap-3 border-t border-border pt-8">
        <Link
          prefetch={false}
          href="/#contatti"
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-transform duration-150 ease-out hover:-translate-y-0.5 motion-reduce:transform-none"
        >
          {contactLabel}
        </Link>
        <Link
          prefetch={false}
          href="/progetti"
          className="inline-flex min-h-11 items-center rounded-md border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
        >
          {allProjectsLabel} →
        </Link>
      </nav>
    </article>
  );
}
