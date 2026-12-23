import { NextResponse } from "next/server";
import { cercaProdotti } from "@/lib/alimentazione/fonti-alimenti";
import { limiteCondiviso } from "@/lib/rate-limit-condiviso";
import { getUser } from "@/lib/supabase/dal";

// Prodotti in commercio da Open Food Facts, per "Cerca un alimento" (l'owner lo
// controlla il proxy). Limite sotto le 10 ricerche al minuto che chiedono loro.
export async function GET(request: Request) {
  if (!(await getUser())) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 100) return NextResponse.json({ error: "Scrivi almeno 3 lettere." }, { status: 400 });
  const limite = await limiteCondiviso("alimenti-cerca", "owner", { max: 8, windowMs: 60_000 });
  if (!limite.allowed) return NextResponse.json({ error: "Troppe ricerche in poco tempo: aspetta un minuto." }, { status: 429 });
  return NextResponse.json({ prodotti: (await cercaProdotti(q)).slice(0, 12) });
}
