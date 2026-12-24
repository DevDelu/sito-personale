import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { getProfilo } from "@/lib/alimentazione/queries";
import { ProfiloForm } from "./profilo-form";

export const metadata: Metadata = { title: "Profilo" };

// Solo altezza ed età (24/12/2026, scelta di Lorenzo); qui potranno stare anche le
// altre misure del corpo.
export default async function ProfiloPage() {
  const profilo = await getProfilo();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profilo" parent={{ href: "/altro", label: "Altro" }} />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Profilo</h1>
      <div data-fb-area="altro.profilo.dati" className="contents">
        <ProfiloForm altezza={profilo?.altezza_cm ?? null} eta={profilo?.eta ?? null} />
      </div>
    </div>
  );
}
