import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const supabaseHostname = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

const CACHE_ASSET_PUBBLICI = "public, max-age=86400, stale-while-revalidate=604800";

// Header di sicurezza applicati a ogni risposta: Vercel imposta alcuni
// default ma non tutti, meglio esplicitarli qui. CSP: niente <object>/<embed>,
// niente <base> iniettato, niente framing, e codice solo dal nostro dominio o da
// Turnstile. Gli script inline restano ammessi: Next.js li usa per idratare e
// vietarli richiede un nonce per richiesta (issue #112), che annullerebbe la
// cache delle pagine pubbliche. form-action resta in sola segnalazione.
const TURNSTILE = "https://challenges.cloudflare.com";
const CSP = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  // wasm: decodifica immagini di pdfjs. unsafe-eval solo in sviluppo (serve a React).
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${TURNSTILE}${process.env.NODE_ENV === "development" ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "worker-src 'self' blob:",
  `frame-src 'self' ${TURNSTILE}`,
].join("; ");

async function headers() {
  return [
    {
      source: "/(.*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        // Isola il contesto di navigazione: nessun popup cross-origin con accesso a window.opener.
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: CSP },
        { key: "Content-Security-Policy-Report-Only", value: "form-action 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
      ],
    },
    {
      // Immagini e icone di public/ non hanno hash nel nome: oggi escono con
      // "max-age=0, must-revalidate", quindi ogni visita le riconvalida.
      // 1 giorno di cache + stale-while-revalidate (no immutable: il nome puo' restare uguale
      // con contenuto nuovo).
      source: "/images/:path*",
      headers: [{ key: "Cache-Control", value: CACHE_ASSET_PUBBLICI }],
    },
    {
      source: "/icons/:path*",
      headers: [{ key: "Cache-Control", value: CACHE_ASSET_PUBBLICI }],
    },
    {
      source: "/splash/:path*",
      headers: [{ key: "Cache-Control", value: CACHE_ASSET_PUBBLICI }],
    },
    {
      source: "/cv-:lingua.pdf",
      headers: [{ key: "Cache-Control", value: CACHE_ASSET_PUBBLICI }],
    },
    {
      // Il service worker non va mai servito da cache: un browser che tiene
      // /sw.js vecchio (il default statico di Vercel/Next per i file in
      // public/ non è "no-store") ritarda di ore l'arrivo di fix come questo
      // stesso commit. Vedi anche il commento in cima a public/sw.js.
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
    },
  ];
}

const nextConfig: NextConfig = {
  // Non dichiarare il framework/versione a ogni risposta (X-Powered-By).
  poweredByHeader: false,
  // Spazio Vercel: le pagine con opengraph-image si portavano dietro tre copie di sharp
  // (~47 MB per funzione, oltre metà del peso del deploy). next/og lo usa solo se c'è,
  // altrimenti disegna con resvg (già incluso in Next); next/image su Vercel è ottimizzato
  // dalla piattaforma, non dalle funzioni. In self-hosting (next start) sharp resta installato.
  outputFileTracingExcludes: { "/**": ["node_modules/sharp/**/*", "node_modules/@img/**/*"] },
  headers,
  images: {
    remotePatterns: supabaseHostname
      ? [
          {
            protocol: "https",
            hostname: supabaseHostname,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
    // Serve solo SVG locali committati da noi in public/ (es. cover dei case
    // study /progetti), mai upload di terzi: rischio XSS minimo, mitigato
    // comunque con sandbox/CSP dedicata sull'endpoint di ottimizzazione
    // immagini, come da raccomandazione Next.js.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
