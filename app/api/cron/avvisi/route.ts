import { NextResponse } from "next/server";
import { avvisaApertura, avvisaDiario, avvisaEventi, avvisaGiornata, avvisaPrezzi, inviaRecapSettimana } from "@/lib/avvisi/invio";
import { sincronizzaGarmin } from "@/lib/garmin/queries";
import { rifiutaSeNonAvvisi } from "@/lib/avvisi/queries";

// La chiama Supabase (avvisi_tick(), migration 044, 045, 047 e 048) solo quando c'è qualcosa da
// mandare: non è un cron di vercel.json. Vedi "Avvisi" in CLAUDE.md.
export const runtime = "nodejs";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const rifiutata = await rifiutaSeNonAvvisi(request);
  if (rifiutata) return rifiutata;

  const corpo = await request.json().catch(() => null);
  try {
    switch (corpo?.tipo) {
      case "eventi": {
        const ids = Array.isArray(corpo.ids) ? corpo.ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)).slice(0, 50) : [];
        return NextResponse.json({ ok: true, inviati: ids.length ? await avvisaEventi(ids) : 0 });
      }
      case "giornata":
        return NextResponse.json({ ok: true, inviati: await avvisaGiornata() });
      case "prezzi":
        return NextResponse.json({ ok: true, inviati: await avvisaPrezzi() });
      case "apertura":
        return NextResponse.json({ ok: true, inviato: await avvisaApertura() });
      case "diario":
        return NextResponse.json({ ok: true, inviato: await avvisaDiario() });
      case "garmin":
        return NextResponse.json({ ok: true, giorni: await sincronizzaGarmin() });
      // "consiglio": nome del giro della migration 044, finché non gira la 045.
      case "settimana":
      case "consiglio":
        return NextResponse.json({ ok: true, inviato: await inviaRecapSettimana() });
      default:
        return NextResponse.json({ error: "Tipo di avviso sconosciuto." }, { status: 400 });
    }
  } catch (e) {
    console.error("Avvisi: giro non riuscito.", (e as Error).message);
    return NextResponse.json({ error: "Avviso non riuscito." }, { status: 500 });
  }
}
