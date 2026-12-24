import type { Metadata } from "next";
import { getSchedeConMeta } from "@/lib/allenamento/queries";
import { SchedeList } from "@/components/allenamento/SchedeList";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Allenamento · Le mie schede" };

export default async function LeMieSchedePage() {
  const schede = await getSchedeConMeta({ includeArchiviate: true });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Le mie schede" parent={{ href: "/altro", label: "Altro" }} />
      <div data-fb-area="allenamenti.schede.lista" className="contents">
        <SchedeList schede={schede} />
      </div>
    </div>
  );
}
