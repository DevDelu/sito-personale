import { NextResponse } from "next/server";
import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { getEventiRange, getImpostazioniAgenda } from "@/lib/agenda/queries";
import { componiPushAgenda } from "@/lib/agenda/digest";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { sendPushToOwner } from "@/lib/push/send";
import { componiBuongiorno } from "@/lib/oggi/buongiorno";
import { statoAttesa } from "@/lib/spese/attesi";
import { getPagamentiAttesi, getUscitePerAttesi } from "@/lib/spese/queries";

function spostaGiorno(data: string, giorni: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + giorni);
  return d.toISOString().slice(0, 10);
}

// Cron mattutino (vercel.json, 7:00 UTC ≈ 9:00 in Italia — Vercel Cron non
// supporta timezone, quindi con l'ora legale l'orario reale scala di 1h,
// stesso limite già accettato per gli altri cron di questo progetto).
// Manda la push "Buongiorno" con gli impegni di oggi e le scadenze, se
// l'interruttore nella pagina Agenda è acceso. Le note del giorno, con la loro
// email, sono state tolte il 22/12/2026 (la tabella note_giorno resta).
export async function GET(request: Request) {
  const rifiutata = rifiutaSeNonCron(request);
  if (rifiutata) return rifiutata;

  const impostazioni = await getImpostazioniAgenda();
  if (impostazioni && !impostazioni.promemoria_note_attivo) {
    return NextResponse.json({ ok: true, inviata: false, motivo: "promemoria disattivato" });
  }

  const data = oggiItaliaISO();

  // Il testo non finisce nei log.
  let pushInviata = false;
  try {
    // Margine di un giorno per parte: il filtro esatto (fuso Roma) è in componiPushAgenda.
    const eventi = await getEventiRange(spostaGiorno(data, -1), spostaGiorno(data, 2));
    const agenda = componiPushAgenda(eventi, data);
    // Pagamenti attesi: se la lettura fallisce (o manca la migration) quella parte
    // resta fuori, l'agenda parte comunque.
    const attesi = await (async () => {
      const { attesi } = await getPagamentiAttesi();
      const attivi = attesi.filter((a) => a.attivo);
      if (!attivi.length) return [];
      const uscite = await getUscitePerAttesi(data);
      return attivi.map((a) => ({ nome: a.nome, stato: statoAttesa(a, uscite, data) }));
    })().catch(() => []);
    const messaggio = componiBuongiorno({
      agenda,
      inScadenza: attesi.filter((x) => x.stato.stato === "in-arrivo" && x.stato.giorni <= 3).map((x) => x.nome),
      nonTrovati: attesi.filter((x) => x.stato.stato === "in-ritardo").length,
    });
    if (messaggio) {
      const esito = await sendPushToOwner({ ...messaggio, url: "/oggi", tag: "agenda-oggi" });
      pushInviata = esito.ok;
    }
  } catch (e) {
    console.error("Agenda note-reminder: push fallita.", (e as Error).message);
  }

  return NextResponse.json({ ok: true, push: pushInviata });
}
