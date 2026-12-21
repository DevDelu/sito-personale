// `resend.emails.send` di norma non lancia: un rifiuto torna in `error`. Qui i
// due casi diventano lo stesso esito. `motivo` è solo il nome dell'errore: il
// messaggio può contenere indirizzi email e non va nei log.
export type EsitoInvio = { ok: true } | { ok: false; motivo: string };

export async function esitoInvio(
  invia: () => Promise<{ error: { name: string } | null }>
): Promise<EsitoInvio> {
  try {
    const { error } = await invia();
    return error ? { ok: false, motivo: error.name } : { ok: true };
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.name : "errore sconosciuto" };
  }
}
