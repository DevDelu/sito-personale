import type { Metadata } from "next";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { HomeGiornata, type DatiHome } from "@/components/oggi/HomeGiornata";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { getEventiRange } from "@/lib/agenda/queries";
import { getPastiByData, getRiepilogoTdee, sommaMacro } from "@/lib/alimentazione/queries";
import { getBudgetMensile, getMovimenti, getTotaliPeriodo } from "@/lib/spese/queries";
import { ritmoBudget } from "@/lib/spese/budget";
import { getImpegniFissi, getSessioni } from "@/lib/allenamento/queries";
import { getPortfolioHistoryByAsset, getPosizioniCorrenti } from "@/lib/investimenti/queries";
import { blocchiDelGiorno, campiona, oraItalia, riepilogoPortafoglio, stessoGiornoMesePrima } from "@/lib/oggi/giornata";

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

  const [eventiRes, impegniRes, sessioniRes, oggiRes, ieriRes, meseRes, mesePrimaRes, movimentiRes, posizioniRes, storicoRes, pastiRes, tdeeRes, budgetRes] =
    await Promise.allSettled([
      getEventiRange(giornoPiu(oggi, -1), giornoPiu(oggi, 2)),
      getImpegniFissi(),
      getSessioni(),
      getTotaliPeriodo(oggi, oggi),
      getTotaliPeriodo(ieri, ieri),
      getTotaliPeriodo(inizioMese, oggi),
      getTotaliPeriodo(mesePrima.inizio, mesePrima.fine),
      getMovimenti({ page: 1, pageSize: 5 }),
      getPosizioniCorrenti(),
      getPortfolioHistoryByAsset(giornoPiu(oggi, -90), oggi),
      getPastiByData(oggi),
      getRiepilogoTdee(),
      getBudgetMensile(),
    ]);

  for (const r of [eventiRes, impegniRes, sessioniRes, oggiRes, ieriRes, meseRes, mesePrimaRes, movimentiRes, posizioniRes, storicoRes, pastiRes, tdeeRes, budgetRes]) {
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
          budget:
            budgetRes.status === "fulfilled" && budgetRes.value.importo
              ? ritmoBudget(budgetRes.value.importo, meseRes.value.uscite, oggi)
              : null,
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
            90
          )
        : [];
    portafoglio = posizioniRes.value.length ? { ...r, storico } : null;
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

  const dati: DatiHome = {
    oggi,
    dataLunga: new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long" }).format(ora),
    oraIniziale: oraItalia(ora),
    nome: "Lorenzo",
    blocchi,
    spese,
    movimenti,
    portafoglio,
    kcal,
    allenamento,
  };

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-5xl">
      <div data-fb-area="oggi.giornata.barra" className="flex items-center justify-between pt-1 md:hidden">
        <span className="flex items-center gap-2 text-[17px] font-bold">
          <span
            aria-hidden="true"
            className="h-[26px] w-[26px] rounded-[9px]"
            style={{ background: "conic-gradient(#3a6ff0,#1fa67a,#f2b33d,#ec5a6a,#3a6ff0)" }}
          />
          Radar
        </span>
        <span className="flex items-center gap-2">
          <PrivacyToggle />
          <ThemeToggle />
        </span>
      </div>
      <HomeGiornata dati={dati} />
    </div>
  );
}
