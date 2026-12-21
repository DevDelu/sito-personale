// fb-aree: nessuna UI, crea (o riprende) la sessione e reindirizza (vedi scripts/check-fb-aree.mjs).
import { redirect } from "next/navigation";
import { requireWriter } from "@/lib/supabase/dal";
import { riprendiSessioneVuota } from "@/lib/allenamento/riprendi-sessione";
import { creaSessione } from "../../actions";

export default async function NuovaSessionePage({
  searchParams,
}: {
  searchParams: Promise<{ scheda?: string }>;
}) {
  const { scheda } = await searchParams;
  if (!scheda) redirect("/allenamenti");

  await requireWriter();
  const vuota = await riprendiSessioneVuota(scheda);
  if (vuota) redirect(`/allenamenti/sessione/${vuota}`);

  const res = await creaSessione(scheda);
  if ("error" in res) redirect("/allenamenti");

  redirect(`/allenamenti/sessione/${res.id}`);
}
