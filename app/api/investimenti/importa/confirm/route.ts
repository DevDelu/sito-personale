import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { daInserire } from "@/lib/investimenti/doppioni";
import { transazioniEsistenti } from "@/lib/investimenti/transazioni-esistenti";
import { validaRigheTransazioni } from "@/lib/validazione/righe-import";

type ConfirmRow = {
  asset_id: string;
  tipo: "buy" | "sell";
  quantita: number;
  prezzo_unitario: number | null;
  data: string;
  note: string | null;
  uguali_salvate?: number;
};

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const valide = validaRigheTransazioni(body?.righe);
  if (!valide.ok) return NextResponse.json({ error: valide.errore }, { status: 400 });
  const righe: ConfirmRow[] = Array.isArray(body?.righe) ? body.righe : [];
  if (righe.length === 0) {
    return NextResponse.json({ error: "Nessuna riga da importare." }, { status: 400 });
  }

  // L'export Fineco è un movimento titoli reale: costo_tipo resta sempre
  // 'verificato' (default della colonna), mai da una scelta dell'utente.
  let nuove: ConfirmRow[];
  try {
    nuove = daInserire(righe, await transazioniEsistenti(righe));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  const saltate = righe.length - nuove.length;
  if (nuove.length === 0) return NextResponse.json({ inserted: 0, saltate });

  const insert = nuove.map((r) => ({
    asset_id: r.asset_id,
    tipo: r.tipo,
    quantita: r.quantita,
    prezzo_unitario: r.prezzo_unitario,
    data: r.data,
    note: r.note,
  }));

  const admin = createAdminClient();
  const { error } = await admin.from("transazioni").insert(insert);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ inserted: insert.length, saltate });
}
