import { after, NextResponse } from "next/server";
import { avvisaDopoImport, storicoPerAvvisi } from "@/lib/avvisi/invio";
import { getUser } from "@/lib/supabase/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ImportRow } from "@/lib/parsers/import-excel";
import { flagDuplicates } from "@/lib/spese/dedup";
import { saltaGiaImportate } from "@/lib/spese/salta-gia-importate";
import { validaRigheSpese } from "@/lib/validazione/righe-import";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const valide = validaRigheSpese(body?.righe);
  if (!valide.ok) return NextResponse.json({ error: valide.errore }, { status: 400 });
  const richieste: (ImportRow & { categoriaSuggerita?: string | null; presenti?: number })[] = Array.isArray(body?.righe)
    ? body.righe
    : [];
  if (richieste.length === 0) {
    return NextResponse.json({ error: "Nessuna riga da importare." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: categorie, error: categorieError } = await admin
    .from("categorie")
    .select("id, nome, tipo");
  if (categorieError) {
    return NextResponse.json({ error: categorieError.message }, { status: 500 });
  }

  const categoriaMap = new Map<string, string>(
    (categorie ?? []).map((c) => [`${c.tipo}|${c.nome.toLowerCase()}`, c.id])
  );

  let controllo;
  try {
    controllo = await flagDuplicates(richieste);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  // flagDuplicates restituisce le righe nello stesso ordine.
  const { daInserire: righe, saltate } = saltaGiaImportate(richieste, controllo);

  const speseInsert = [];
  const depositiInsert = [];

  for (const riga of righe) {
    const categoriaId = categoriaMap.get(`${riga.tipo}|${riga.categoria.toLowerCase()}`);
    if (!categoriaId) {
      return NextResponse.json(
        { error: `Categoria "${riga.categoria}" non trovata per tipo ${riga.tipo}.` },
        { status: 400 }
      );
    }

    const row = {
      importo: riga.importo,
      titolo: riga.titolo,
      descrizione: riga.descrizione,
      categoria_id: categoriaId,
      nominativo: riga.nominativo,
      dettaglio: riga.dettaglio,
      data: riga.data,
      fonte: riga.fonte,
      categoria_suggerita: riga.categoriaSuggerita ?? null,
    };

    if (riga.tipo === "spesa") speseInsert.push(row);
    else depositiInsert.push(row);
  }

  // Va letto prima dell'inserimento: serve a riconoscere le spese fuori dal solito.
  const storico = speseInsert.length > 0 ? await storicoPerAvvisi() : null;

  if (speseInsert.length > 0) {
    const { error } = await admin.from("spese").insert(speseInsert);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (depositiInsert.length > 0) {
    const { error } = await admin.from("depositi").insert(depositiInsert);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (speseInsert.length > 0) {
    const nuove = speseInsert.map((r) => ({ titolo: r.titolo, importo: Number(r.importo), data: r.data }));
    after(() => avvisaDopoImport(nuove, storico));
  }

  return NextResponse.json({
    insertedSpese: speseInsert.length,
    insertedDepositi: depositiInsert.length,
    saltateGiaPresenti: saltate,
  });
}
