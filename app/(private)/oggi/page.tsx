import type { Metadata } from "next";
import { curiosita } from "@/lib/oggi/curiosita";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { HomeGiornata, type DatiHome } from "@/components/oggi/HomeGiornata";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getEventiCalendario } from "@/lib/agenda/calendario";
import { getPastiByData, getRiepilogoTdee, sommaMacro } from "@/lib/alimentazione/queries";
import { getSaluteGarmin } from "@/lib/garmin/queries";
import { getMovimenti, getTotaliPeriodo } from "@/lib/spese/queries";
import { getImpegniFissi, getSessioniFatte } from "@/lib/allenamento/queries";
import { getPortfolioHistoryByAsset, getPosizioniCorrenti } from "@/lib/investimenti/queries";
import { blocchiDelGiorno, campiona, eventiInteri, oraItalia, prossimiGiorni, riepilogoPortafoglio, stessoGiornoMesePrima } from "@/lib/oggi/giornata";

export const metadata: Metadata = { title: "Oggi" };

// Home dell'area privata in stile life planner (prototipo "Radar home giornata").
// Solo dati veri: ogni lettura è in Promise.allSettled e, se fallisce, la sua
// parte mostra "non disponibile" invece di rompere la pagina. Nessuna chiamata
// esterna: i prezzi del portafoglio sono quelli già salvati (li aggiorna
// /investimenti all'apertura, vedi "Budget Vercel" in CLAUDE.md).

function giornoPiu(iso: string, giorni: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + giorni);
  return d.toISOString().slice(0, 10);
}

const nomeMese = (iso: string) =>
  new Intl.DateTimeFormat("it-IT", { month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

export default async function OggiPage() {
  const ora = new Date();
  const oggi = oggiItaliaISO(ora);
  const ieri = giornoPiu(oggi, -1);
  const inizioMese = `${oggi.slice(0, 8)}01`;
  const mesePrima = stessoGiornoMesePrima(oggi);
  const giornoSettimana = (new Date(`${oggi}T12:00:00Z`).getUTCDay() + 6) % 7;

  const [eventiRes, impegniRes, sessioniRes, oggiRes, ieriRes, meseRes, mesePrimaRes, movimentiRes, posizioniRes, storicoRes, pastiRes, tdeeRes, saluteRes] =
    await Promise.allSettled([
      getEventiCalendario(oggi, giornoPiu(oggi, 7)),
      getImpegniFissi(),
      getSessioniFatte(),
      getTotaliPeriodo(oggi, oggi),
      getTotaliPeriodo(ieri, ieri),
      getTotaliPeriodo(inizioMese, oggi),
      getTotaliPeriodo(mesePrima.inizio, mesePrima.fine),
      getMovimenti({ page: 1, pageSize: 5 }),
      getPosizioniCorrenti(),
      getPortfolioHistoryByAsset(giornoPiu(oggi, -90), oggi),
      getPastiByData(oggi),
      getRiepilogoTdee(),
      getSaluteGarmin(giornoPiu(oggi, -6), oggi),
    ]);

  for (const r of [eventiRes, impegniRes, sessioniRes, oggiRes, ieriRes, meseRes, mesePrimaRes, movimentiRes, posizioniRes, storicoRes, pastiRes, tdeeRes, saluteRes]) {
    if (r.status === "rejected") console.error("[oggi] lettura fallita:", r.reason);
  }

  const impegniOggi =
    impegniRes.status === "fulfilled"
      ? impegniRes.value
          .filter((i) => i.attivo && i.giorno_settimana === giornoSettimana)
          .sort((a, b) => (a.orario ?? "").localeCompare(b.orario ?? ""))
      : null;

  const blocchi =
    eventiRes.status === "fulfilled"
      ? blocchiDelGiorno(eventiRes.value, impegniOggi ?? [], oggi, (iso) => oggiItaliaISO(new Date(iso)))
      : null;

  const spese: DatiHome["spese"] =
    oggiRes.status === "fulfilled" && ieriRes.status === "fulfilled" && meseRes.status === "fulfilled"
      ? {
          oggi: oggiRes.value.uscite,
          ieri: ieriRes.value.uscite,
          mese: meseRes.value.uscite,
          mesePrima: mesePrimaRes.status === "fulfilled" ? mesePrimaRes.value.uscite : null,
          nomeMese: nomeMese(oggi),
          nomeMesePrima: nomeMese(mesePrima.inizio),
        }
      : null;

  const movimenti: DatiHome["movimenti"] =
    movimentiRes.status === "fulfilled"
      ? movimentiRes.value.rows.map((m) => ({
          id: m.id,
          titolo: m.titolo || m.descrizione || "Movimento",
          data: m.data,
          categoria: m.categoria_nome ?? "Senza categoria",
          colore: m.categoria_colore ?? "var(--cat-altro)",
          importo: m.importo,
          tipo: m.tipo,
        }))
      : null;

  let portafoglio: DatiHome["portafoglio"] = null;
  if (posizioniRes.status === "fulfilled") {
    const r = riepilogoPortafoglio(
      posizioniRes.value.map((p) => ({
        ticker: p.asset.ticker,
        nome: p.asset.nome,
        tipo: p.asset.tipo,
        valore: p.valoreAttuale,
        costo: p.costoTotaleCarico,
        plus: p.plusvalenzaAssoluta,
      }))
    );
    const storico =
      storicoRes.status === "fulfilled"
        ? campiona(
            storicoRes.value.punti.map((p) => ({ data: p.data, totale: Number(p.totale) })),
            40
          )
        : [];
    portafoglio = posizioniRes.value.length ? { valore: r.valore, plusPct: r.plusPct, storico: storico.map((x) => x.totale) } : null;
  }

  const kcal: DatiHome["kcal"] =
    pastiRes.status === "fulfilled"
      ? {
          mangiate: Math.round(sommaMacro(pastiRes.value).kcal),
          target: tdeeRes.status === "fulfilled" && tdeeRes.value.ok ? tdeeRes.value.targetKcal : null,
        }
      : null;

  const allenamento: DatiHome["allenamento"] =
    impegniOggi === null
      ? null
      : {
          titolo: impegniOggi[0]?.titolo ?? null,
          orario: impegniOggi[0]?.orario ?? null,
          fatto: sessioniRes.status === "fulfilled" ? sessioniRes.value.some((x) => x.data === oggi) : false,
        };

  const garmin = saluteRes.status === "fulfilled" ? saluteRes.value : null;
  const saluteOggi = garmin?.giorni.find((g) => g.data === oggi);
  const salute: DatiHome["salute"] = garmin && {
    sonnoMin: saluteOggi?.sonno_min ?? null,
    passi: saluteOggi?.passi ?? null,
    obiettivoPassi: garmin.giorni.findLast((g) => g.passi_obiettivo)?.passi_obiettivo ?? 10_000,
    collegato: garmin.garmin !== null,
  };

  const dati: DatiHome = {
    oggi,
    dataLunga: new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long" }).format(ora),
    oraIniziale: oraItalia(ora),
    istante: ora.getTime(),
    nome: "Lorenzo",
    curiosita: curiosita({
      oggi,
      istante: ora.getTime(),
      passi: salute?.passi ?? null,
      obiettivoPassi: salute?.obiettivoPassi ?? 10_000,
      sonnoMin: salute?.sonnoMin ?? null,
      kcal,
      mese: spese && { speso: spese.mese, prima: spese.mesePrima, nomePrima: spese.nomeMesePrima },
      ultimoAllenamento: sessioniRes.status === "fulfilled" ? (sessioniRes.value[0]?.data ?? null) : null,
    }),
    blocchi,
    prossimi:
      eventiRes.status === "fulfilled"
        ? prossimiGiorni(
            eventiRes.value,
            impegniRes.status === "fulfilled" ? impegniRes.value.filter((i) => i.attivo) : [],
            oggi,
            (iso) => oggiItaliaISO(new Date(iso))
          )
        : [],
    interi: eventiRes.status === "fulfilled" ? eventiInteri(eventiRes.value, oggi) : [],
    spese,
    movimenti,
    portafoglio,
    salute,
    kcal,
    allenamento,
  };

  return (
    <div data-fb-area="oggi.giornata.pagina" className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-5xl">
      <BarraGiornata />
      <HomeGiornata dati={dati} />
    </div>
  );
}
