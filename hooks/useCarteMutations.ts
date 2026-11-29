"use client";

import { useState } from "react";
import { eseguiMutazione } from "@/hooks/eseguiMutazione";
import { modificaCarta, eliminaCarta, type ModificaCartaPatch } from "@/app/(private)/carte/actions";

export function useCarteMutations() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateCarta(id: number, cardId: number, patch: ModificaCartaPatch) {
    await eseguiMutazione(() => modificaCarta(id, cardId, patch), setPending, setError);
  }

  async function deleteCarta(id: number) {
    await eseguiMutazione(() => eliminaCarta(id), setPending, setError);
  }

  return { updateCarta, deleteCarta, pending, error };
}
