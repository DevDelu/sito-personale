import { NextResponse } from "next/server";
import { rifiutaSeNonCron } from "@/lib/cron/auth";
import { getEventiRange, getImpostazioniAgenda } from "@/lib/agenda/queries";
import { componiPushAgenda } from "@/lib/agenda/digest";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { sendPushToOwner } from "@/lib/push/send";
import { componiBuongiorno } from "@/lib/oggi/buongiorno";
import { ritmoBudget } from "@/lib/spese/budget";
import { statoAttesa } from "@/lib/spese/attesi";
import { getBudgetMensile, getPagamentiAttesi, getTotaliPeriodo, getUscitePerAttesi } from "@/lib/spese/queries";

function spostaGiorno(data: string, giorni: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + giorni);
  return d.toISOString().slice(0, 10);
}

// Cron mattutino (vercel.json, 7:00 UTC ≈ 9:00 in Italia — Vercel Cron non
// supporta timezone, quindi con l'ora legale l'orario reale scala di 1h,
// stesso limite già accettato per gli altri cron di questo progetto).
// Manda la push "Buongiorno" con gli impegni di oggi, budget e scadenze, se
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
    // Budget e pagamenti attesi: se una lettura fallisce (o manca la migration)
    // quella parte resta fuori, l'agenda parte comunque.
    const [budget, attesi] = await Promise.all([
      (async () => {
        const b = await getBudgetMensile();
        if (!b.importo) return null;
        const mese = await getTotaliPeriodo(`${data.slice(0, 8)}01`, data);
        return ritmoBudget(b.importo, mese.uscite, data);
      })().catch(() => null),
      (async () => {
        const { attesi } = await getPagamentiAttesi();
        const attivi = attesi.filter((a) => a.attivo);
        if (!attivi.length) return [];
        const uscite = await getUscitePerAttesi(data);
        return attivi.map((a) => ({ nome: a.nome, stato: statoAttesa(a, uscite, data) }));
      })().catch(() => []),
    ]);
    const messaggio = componiBuongiorno({
      agenda,
      perGiorno: budget ? budget.perGiorno : null,
      budgetSuperato: !!budget && budget.residuo <= 0,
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
