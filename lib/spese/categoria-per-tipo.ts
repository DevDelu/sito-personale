import { NOME_CATEGORIA_DEFAULT } from "./categoria-default.ts";

type CategoriaMinima = { id: string; nome: string; tipo: string };

// Spostando un movimento tra spese ed entrate la sua categoria è del tipo
// vecchio: si passa a quella con lo stesso nome nel tipo nuovo, altrimenti ad
// "Altro". Una riga senza categoria resta senza.
export function categoriaPerNuovoTipo(
  categoriaId: string | null,
  categorie: CategoriaMinima[],
  tipo: string
): string | null {
  if (!categoriaId) return null;
  const attuale = categorie.find((c) => c.id === categoriaId);
  if (attuale?.tipo === tipo) return categoriaId;
  const cerca = (nome: string) =>
    categorie.find((c) => c.tipo === tipo && c.nome.toLowerCase() === nome.toLowerCase())?.id;
  return (attuale && cerca(attuale.nome)) || cerca(NOME_CATEGORIA_DEFAULT) || null;
}

export const categoriaDelTipo = (categoriaId: string, categorie: CategoriaMinima[], tipo: string): boolean =>
  categorie.some((c) => c.id === categoriaId && c.tipo === tipo);
