import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { PagamentiAttesi } from "@/components/spese/PagamentiAttesi";
import { SIDEBAR_SECTIONS } from "@/lib/sidebar-config";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getCorrezioniRicorrenti, getPagamentiAttesi, getSpesePerRicorrenti, getUscitePerAttesi } from "@/lib/spese/queries";
import { applicaCorrezioni, trovaRicorrenti } from "@/lib/spese/ricorrenti";
import { costoMensile, statoAttesa, suggerimenti } from "@/lib/spese/attesi";

export const metadata: Metadata = { title: "Spese · Attesi" };

const SPESE_SEGMENTI = SIDEBAR_SECTIONS.find((s) => s.id === "spese")!.subsections!.filter((s) => !s.label.startsWith("+"));

export default async function AttesiPage() {
  const oggi = oggiItaliaISO();
  const [{ attesi, mancaTabella }, uscite, perRicorrenti, { correzioni }] = await Promise.all([
    getPagamentiAttesi(),
    getUscitePerAttesi(oggi),
    getSpesePerRicorrenti(oggi),
    getCorrezioniRicorrenti(),
  ]);
  const righe = attesi.map((a) => ({ attesa: a, stato: statoAttesa(a, uscite, oggi) }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attesi" parent={{ href: "/spese", label: "Spese" }} action={<PrivacyToggle />} />
      <SegmentedControl items={SPESE_SEGMENTI} />
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-xl font-semibold tracking-tight">Bollette e abbonamenti attesi</h1>
        <p className="text-sm text-muted">Cosa ti aspetti di pagare e se è già passato tra i movimenti caricati.</p>
      </div>
      <div data-fb-area="spese.attesi.elenco" className="contents">
        {mancaTabella ? (
          <p className="card p-4 text-[15px]">
            Manca la migration 040 su Supabase (supabase/040_pagamenti_attesi.sql): eseguila nell&apos;SQL Editor e ricarica.
          </p>
        ) : (
          <PagamentiAttesi
            oggi={oggi}
            righe={righe}
            costoMensile={costoMensile(attesi)}
            suggerimenti={suggerimenti(applicaCorrezioni(trovaRicorrenti(perRicorrenti, oggi), correzioni).attive, attesi)}
          />
        )}
      </div>
    </div>
  );
}
