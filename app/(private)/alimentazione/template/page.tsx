import type { Metadata } from "next";
import { getAlimenti } from "@/lib/alimentazione/queries";
import { getTemplatePasti } from "@/lib/alimentazione/template";
import { TemplateGrid } from "@/components/alimentazione/TemplateGrid";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Alimentazione · Template settimanale" };

export default async function TemplateSettimanalePage() {
  const [templates, alimenti] = await Promise.all([getTemplatePasti(), getAlimenti()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Template settimanale" parent={{ href: "/alimentazione", label: "Alimentazione" }} />

      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Template settimanale</h1>
        <p className="text-sm text-muted">
          Una cella per ogni giorno × tipo pasto. Clicca una cella per impostare nome e composizione (alimento +
          grammi). Le quantità seminate sono placeholder di partenza: correggile qui in base al piano reale.
        </p>
      </div>

      <div data-fb-area="alimentazione.template.griglia" className="contents">
        <TemplateGrid templates={templates} alimenti={alimenti} />
      </div>
    </div>
  );
}
