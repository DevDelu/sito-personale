import { NextResponse } from "next/server";
import { getEventiCalendario } from "@/lib/agenda/calendario";
import { getUser } from "@/lib/supabase/dal";
import { isOwner, isTester } from "@/lib/supabase/owner";

// Eventi di un periodo, per i mesi fuori da quelli caricati con la pagina.
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_GIORNI = 100;

export async function GET(request: Request) {
  const user = await getUser();
  if (!user || (!isOwner(user.email) && !isTester(user.email))) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const da = q.get("da") ?? "";
  const a = q.get("a") ?? "";
  const giorni = (Date.parse(a) - Date.parse(da)) / 86_400_000;
  if (!DATA.test(da) || !DATA.test(a) || !(giorni > 0 && giorni <= MAX_GIORNI)) {
    return NextResponse.json({ error: "Periodo non valido." }, { status: 400 });
  }
  try {
    return NextResponse.json({ eventi: await getEventiCalendario(da, a) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Agenda: eventi del periodo non letti.", (e as Error).message);
    return NextResponse.json({ error: "Non riesco a leggere gli eventi." }, { status: 500 });
  }
}
