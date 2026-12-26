import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { getProfilo, getUltimoPeso } from "@/lib/alimentazione/queries";
import { ProfiloForm } from "./profilo-form";

export const metadata: Metadata = { title: "Profilo" };

// Altezza, età e (dal 26/12/2026) attività e obiettivo, da cui dipendono le kcal del
// giorno. Qui potranno stare anche le altre misure del corpo.
export default async function ProfiloPage() {
  const [profilo, peso] = await Promise.all([getProfilo(), getUltimoPeso()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profilo" parent={{ href: "/altro", label: "Altro" }} />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Profilo</h1>
      <div data-fb-area="altro.profilo.dati" className="contents">
        <ProfiloForm
          altezza={profilo?.altezza_cm ?? null}
          eta={profilo?.eta ?? null}
          sesso={profilo?.sesso ?? null}
          pesoKg={peso?.peso_kg ?? null}
          attivita={profilo?.livello_attivita ?? "sedentario"}
          fase={profilo?.fase_obiettivo ?? "mantenimento"}
          percentuale={profilo?.percentuale_fase ?? 0}
        />
      </div>
    </div>
  );
}
