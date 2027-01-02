"use client";

import { Sheet } from "@/components/ui/Sheet";
import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { consigliDi } from "@/lib/allenamento/consigli";
import { Figura } from "./Figura";
import { TutorialLink } from "./TutorialLink";

// Come si fa un esercizio: movimento, mani e piedi, cosa deve lavorare, errori.
export function ConsigliEsercizio({ nome, nota, azione, onChiudi }: { nome: string; nota: string | null; azione: string; onChiudi: () => void }) {
  return (
    <Sheet onClose={onChiudi} area="allenamenti.sessione.consigli" className="flex flex-col gap-4 p-5">
      <TestataFoglio titolo={nome} onIndietro={onChiudi} />
      <div className="mx-auto w-full max-w-[230px]">
        <Figura nome={nome} />
      </div>
      <dl className="flex flex-col gap-3">
        {consigliDi(nome).map((c) => (
          <div key={c.titolo}>
            <dt className="font-semibold">{c.titolo}</dt>
            <dd className="text-muted">{c.testo}</dd>
          </div>
        ))}
        {nota && (
          <div>
            <dt className="font-semibold">Nota</dt>
            <dd className="text-muted">{nota}</dd>
          </div>
        )}
      </dl>
      <TutorialLink esercizioNome={nome} />
      <PiedeFoglio>
        <button type="button" onClick={onChiudi} className="btn-primary">
          {azione}
        </button>
      </PiedeFoglio>
    </Sheet>
  );
}
