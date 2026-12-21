// PostgREST risponde con al massimo 1000 righe e taglia il resto senza errore:
// trenta sessioni di serie le superano.
type Risposta<T> = { data: T[] | null; error: { message: string } | null };

export async function leggiAPagine<T>(
  pagina: (da: number, a: number) => PromiseLike<Risposta<T>>,
  quante = 1000
): Promise<Risposta<T>> {
  const tutte: T[] = [];
  for (let da = 0; ; da += quante) {
    const { data, error } = await pagina(da, da + quante - 1);
    if (error) return { data: null, error };
    tutte.push(...(data ?? []));
    if ((data?.length ?? 0) < quante) return { data: tutte, error: null };
  }
}
