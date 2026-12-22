// PostgREST restituisce al massimo 1000 righe per richiesta, senza errore: una
// lettura "di tutto" va fatta a pagine. L'ordinamento della query deve essere
// univoco (nessuna riga a pari merito), altrimenti le pagine si sovrappongono.
export const RIGHE_PER_PAGINA = 1000;

type Pagina<T> = { data: T[] | null; error: { message: string } | null };

// `insieme`: quante pagine chiedere in parallelo. Per una tabella che si sa
// lunga evita di aspettare le pagine una dopo l'altra; oltre la fine il
// database risponde vuoto, quindi una pagina di troppo non costa quasi nulla.
export async function tutteLeRighe<T>(
  leggi: (da: number, a: number) => PromiseLike<Pagina<T>>,
  insieme = 1
): Promise<T[]> {
  const righe: T[] = [];
  for (let prima = 0; ; prima += insieme) {
    const pagine = await Promise.all(
      Array.from({ length: insieme }, (_, i) => {
        const da = (prima + i) * RIGHE_PER_PAGINA;
        return leggi(da, da + RIGHE_PER_PAGINA - 1);
      })
    );
    for (const { data, error } of pagine) {
      if (error) throw new Error(error.message);
      righe.push(...(data ?? []));
      if (!data || data.length < RIGHE_PER_PAGINA) return righe;
    }
  }
}
