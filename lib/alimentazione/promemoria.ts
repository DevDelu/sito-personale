import "server-only";
import { NextResponse } from "next/server";
import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { getPastiByData } from "@/lib/alimentazione/queries";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { sendPushToOwner } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { oraItalia } from "@/lib/oggi/giornata";
import { MOMENTI_PROMEMORIA, pastoMancante, type MomentoPromemoria } from "./pasto-assistente";

// Promemoria acceso? Se la tabella (043) manca o la lettura fallisce, sì.
export async function promemoriaAttivi(): Promise<Record<MomentoPromemoria, boolean>> {
  const tutti = Object.fromEntries(MOMENTI_PROMEMORIA.map((m) => [m.momento, true])) as Record<MomentoPromemoria, boolean>;
  try {
    const { data, error } = await createAdminClient().from("promemoria_pasti").select("momento, attivo");
    if (error) return tutti;
    for (const r of data ?? []) if (r.momento in tutti) tutti[r.momento as MomentoPromemoria] = r.attivo;
  } catch {
    // resta tutto acceso
  }
  return tutti;
}

// Gestore comune delle route cron dei promemoria pasto: se il promemoria è
// acceso e il pasto di quel momento manca, una notifica che apre Alimentazione.
export async function gestisciPromemoriaPasto(request: Request, momento: MomentoPromemoria) {
  const rifiutata = rifiutaSeNonCron(request);
  if (rifiutata) return rifiutata;

  const attivi = await promemoriaAttivi();
  if (!attivi[momento]) return NextResponse.json({ ok: true, inviata: false, motivo: "promemoria spento" });

  const pasti = await getPastiByData(oggiItaliaISO());
  if (!pastoMancante(momento, pasti, (iso) => oraItalia(new Date(iso)))) {
    return NextResponse.json({ ok: true, inviata: false, motivo: "pasto già registrato" });
  }
  const m = MOMENTI_PROMEMORIA.find((x) => x.momento === momento)!;
  const risultato = await sendPushToOwner({ title: m.titolo, body: m.corpo, url: "/alimentazione", tag: `alimentazione-${momento}` });
  return NextResponse.json({ inviata: true, risultato });
}
