import { getLocale, getTranslations } from "next-intl/server";
import { getFeaturedProjects } from "@/lib/projects";
import { ProjectCard } from "@/components/progetti/project-card";
import { RevealGroup, RevealItem } from "@/components/progetti/reveal";
import { SectionHeading } from "@/components/home/section-heading";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";

export async function FeaturedProjects() {
  const locale = await getLocale();
  const projects = getFeaturedProjects(locale, 3);
  if (projects.length === 0) return null;

  const t = await getTranslations("FeaturedProjects");
  const tCategory = await getTranslations("ProjectCategory");

  return (
    <section id="progetti" className="mx-auto w-full max-w-5xl border-t border-border px-6 py-16">
      <RevealGroup>
        <RevealItem className="flex items-baseline justify-between gap-4">
          <div>
            <SectionHeading>{t("title")}</SectionHeading>
          </div>
          <Link
            prefetch={false}
            href="/progetti"
            className="group/link inline-flex min-h-[44px] shrink-0 items-center gap-1.5 font-mono text-sm text-muted transition-colors hover:text-foreground"
          >
            {t("viewAll")}
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover/link:translate-x-1"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </RevealItem>
        <RevealItem className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(260px,340px))] gap-6">
          {projects.map((project) => (
            <ProjectCard
              key={project.slug}
              project={project}
              categoryLabel={tCategory(project.category)}
            />
          ))}
        </RevealItem>
      </RevealGroup>
    </section>
  );
}
