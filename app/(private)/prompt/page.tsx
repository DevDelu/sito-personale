import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { PromptBuilder } from "@/components/prompt-builder/PromptBuilder";
import { datiPromptBuilder } from "@/lib/prompt-builder/queries";

export const metadata: Metadata = { title: "Prompt Builder" };

// Prompt Builder: compone prompt per Gemini e Claude dal contesto salvato dei
// progetti di lavoro (vedi CLAUDE.md > "Prompt Builder").
export default async function PromptPage() {
  let dati;
  try {
    dati = await datiPromptBuilder();
  } catch (e) {
    const manca = /pb_|does not exist|relation/i.test((e as Error).message);
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Prompt Builder" parent={{ href: "/altro", label: "Altro" }} />
        <div data-fb-area="prompt.contesti.progetti" className="contents">
          <p className="card p-4 text-[15px]">
            {manca
              ? "Manca la migration 038 su Supabase (supabase/038_prompt_builder.sql): eseguila nell'SQL Editor e ricarica."
              : "Non riesco a leggere i dati del Prompt Builder. Riprova tra poco."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title="Prompt Builder" parent={{ href: "/altro", label: "Altro" }} />
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Prompt Builder</h1>
        <p className="text-sm text-muted">Dai il contesto dei tuoi progetti, scegli il deliverable, copia il prompt per Gemini o Claude.</p>
      </div>
      <PromptBuilder {...dati} />
    </div>
  );
}
