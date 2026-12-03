"use client";

import { useState } from "react";
import { eseguiMutazione } from "@/hooks/eseguiMutazione";
import { creaImpegnoFisso, eliminaImpegnoFisso, type ImpegnoFissoPatch } from "@/app/(private)/allenamenti/actions";

export function useImpegniMutations() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function creaImpegno(patch: ImpegnoFissoPatch) {
    await eseguiMutazione(() => creaImpegnoFisso(patch), setPending, setError);
  }

  async function eliminaImpegno(id: string) {
    await eseguiMutazione(() => eliminaImpegnoFisso(id), setPending, setError);
  }

  return { creaImpegno, eliminaImpegno, pending, error };
}
