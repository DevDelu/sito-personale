"use client";

import { useRouter } from "next/navigation";
import { nomeTarget } from "@/lib/prompt-builder/modello";
import type { VoceCronologia } from "@/lib/prompt-builder/queries";
import { eliminaCronologia } from "@/app/(private)/prompt/actions";
import { Copia } from "./pezzi";

export function Cronologia({ voci, onApri }: { voci: VoceCronologia[]; onApri: (prompt: string) => void }) {
  const router = useRouter();
  return (
    <div data-fb-area="prompt.cronologia.elenco" className="contents">
      <ul className="flex flex-col gap-3">
        {voci.length === 0 && <li className="card p-4 text-sm text-muted">Ancora nessun prompt. Quelli che generi finiscono qui.</li>}
        {voci.map((h) => (
          <li key={h.id} className="card flex flex-col gap-2 p-4" data-fb-entita={`prompt:${h.id}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <b>
                {h.deliverable || "Prompt"} · {h.progetto_nome ?? "Nessun progetto"}
              </b>
              <span className="text-[13px] text-muted">
                {nomeTarget(h.target)} ·{" "}
                {new Date(h.created_at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </div>
            {h.richiesta && <p className="line-clamp-2 text-sm text-muted">{h.richiesta}</p>}
            <div className="flex flex-wrap gap-2">
              <Copia testo={h.prompt} />
              <button type="button" className="btn-secondary min-h-[44px]" onClick={() => onApri(h.prompt)}>
                Apri in Componi
              </button>
              <button
                type="button"
                className="btn-secondary min-h-[44px] text-stamp"
                onClick={async () => {
                  await eliminaCronologia(h.id);
                  router.refresh();
                }}
              >
                Elimina
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
