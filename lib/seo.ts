import type { Metadata } from "next";

// Metadata condivisi dalle pagine pubbliche (app/[locale]/): anteprima giusta
// quando il link viene condiviso o cercato, più hreflang IT/EN.
// Puro (niente next-intl qui) così si testa con node:test.

export const LOCALI_PUBBLICHE = ["it", "en"] as const;
const LOCALE_DEFAULT = "it";
const OG_LOCALE: Record<string, string> = { it: "it_IT", en: "en_US" };
const IMMAGINE_OG = "/images/lorenzo-about.webp";
export const LINKEDIN_URL = "https://www.linkedin.com/in/lorenzo-de-luca-83819a277/";

// Base assoluta per og:image/canonical. In produzione su Vercel, senza
// NEXT_PUBLIC_SITE_URL, VERCEL_URL è l'URL del singolo deploy: meglio il
// dominio di produzione del progetto.
export function baseUrlPubblica(env: Record<string, string | undefined> = process.env): string {
  if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL;
  if (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return "http://localhost:3000";
}

// localePrefix "as-needed" (i18n/routing.ts): IT senza prefisso, EN su /en.
export function percorsoLocalizzato(percorso: string, locale: string): string {
  const pulito = percorso === "/" ? "" : percorso;
  if (locale === LOCALE_DEFAULT) return pulito || "/";
  return `/${locale}${pulito}`;
}

export function alternatesPubbliche(percorso: string, locale: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of LOCALI_PUBBLICHE) languages[l] = percorsoLocalizzato(percorso, l);
  languages["x-default"] = percorsoLocalizzato(percorso, LOCALE_DEFAULT);
  return { canonical: percorsoLocalizzato(percorso, locale), languages };
}

export function metadataPubblica({
  locale,
  percorso,
  title,
  description,
  immagineOg = "/opengraph-image",
}: {
  locale: string;
  percorso: string;
  title: string;
  description: string;
  // Percorso (non localizzato) dell'immagine OG: di default quella della home,
  // un progetto passa la sua (app/[locale]/progetti/[slug]/opengraph-image).
  immagineOg?: string;
}): Metadata {
  // La home prende l'immagine dalla convenzione app/[locale]/opengraph-image;
  // le pagine annidate, con il loro openGraph, non la ereditano: indirizzo esplicito.
  const immagine =
    percorso === "/" ? undefined : [{ url: percorsoLocalizzato(immagineOg, locale), width: 1200, height: 630 }];
  return {
    title,
    description,
    alternates: alternatesPubbliche(percorso, locale),
    openGraph: {
      ...(immagine && { images: immagine }),
      type: "website",
      siteName: "Lorenzo De Luca",
      locale: OG_LOCALE[locale] ?? OG_LOCALE[LOCALE_DEFAULT],
      url: percorsoLocalizzato(percorso, locale),
      title,
      description,
      // images: le aggiunge Next dalla convenzione app/[locale]/opengraph-image.tsx
    },
    twitter: { card: "summary_large_image", title, description, ...(immagine && { images: immagine.map((i) => i.url) }) },
  };
}

// JSON-LD sicuro dentro <script>: niente "<" letterali (guida Next.js).
export function jsonLdSicuro(dati: unknown): string {
  return JSON.stringify(dati).replace(/</g, "\\u003c");
}

export function personaJsonLd({ base, jobTitle }: { base: string; jobTitle: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Lorenzo De Luca",
    url: base,
    image: new URL(IMMAGINE_OG, base).toString(),
    jobTitle,
    sameAs: [LINKEDIN_URL],
    knowsLanguage: ["it", "en"],
  };
}

// Voci della sitemap: ogni pagina pubblica in IT ed EN, con le alternative di
// lingua. Pura (riceve gli slug) così si testa senza leggere i file MDX.
export function vociSitemap(base: string, slugProgetti: string[]) {
  const percorsi = ["/", "/progetti", "/progetti/diario", ...slugProgetti.map((s) => `/progetti/${s}`)];
  const assoluto = (percorso: string, locale: string) =>
    new URL(percorsoLocalizzato(percorso, locale), base).toString();
  return percorsi.flatMap((percorso) =>
    LOCALI_PUBBLICHE.map((locale) => ({
      url: assoluto(percorso, locale),
      alternates: {
        languages: Object.fromEntries(LOCALI_PUBBLICHE.map((l) => [l, assoluto(percorso, l)])),
      },
    }))
  );
}

// Rotte che i crawler non devono visitare (area privata, login, API).
export const PERCORSI_NON_INDICIZZABILI = [
  "/spese",
  "/investimenti",
  "/carte",
  "/allenamenti",
  "/agenda",
  "/alimentazione",
  "/impostazioni",
  "/altro",
  "/feedback",
  "/assistente",
  "/trading",
  "/prompt",
  "/login",
  "/reset-password",
  "/auth",
  "/api",
];

const ETICHETTE_BREADCRUMB: Record<string, { home: string; progetti: string }> =
  {
    it: { home: "Home", progetti: "Progetti" },
    en: { home: "Home", progetti: "Projects" },
  };

// Dati strutturati di un case study: CreativeWork + BreadcrumbList
// (Home > Progetti > progetto). URL assoluti, lingua della pagina.
export function progettoJsonLd({
  base,
  locale,
  slug,
  nome,
  descrizione,
}: {
  base: string;
  locale: string;
  slug: string;
  nome: string;
  descrizione: string;
}) {
  const etichette =
    ETICHETTE_BREADCRUMB[locale] ?? ETICHETTE_BREADCRUMB[LOCALE_DEFAULT];
  const url = (percorso: string) =>
    new URL(percorsoLocalizzato(percorso, locale), base).toString();
  const urlProgetto = url(`/progetti/${slug}`);
  const opera = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: nome,
    ...(descrizione && { description: descrizione }),
    url: urlProgetto,
    inLanguage: locale,
    author: {
      "@type": "Person",
      name: "Lorenzo De Luca",
      url: new URL(base).toString(),
    },
  };
  const briciole = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: etichette.home,
        item: url("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: etichette.progetti,
        item: url("/progetti"),
      },
      { "@type": "ListItem", position: 3, name: nome, item: urlProgetto },
    ],
  };
  return { opera, briciole };
}
