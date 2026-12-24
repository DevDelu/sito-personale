"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { eliminaBusta } from "@/app/(private)/altro/buste-paga/actions";
import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { Sheet } from "@/components/ui/Sheet";
import { nomeMese, type Avviso } from "@/lib/buste-paga/controlli";
import type { Busta, Voce } from "@/lib/buste-paga/tipi";
import { composizione, differenze, gruppoVoce, NOME_GRUPPO, spiegaVoce, type Gruppo } from "@/lib/buste-paga/voci";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import { formatCurrency } from "@/lib/spese-utils";
import { mostraToast } from "@/lib/toast/bus";

const conSegno = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatCurrency(Math.abs(n))}`;
const quantita = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

export function DettaglioBusta({
  busta: b,
  titolo,
  precedente,
  avvisi,
  onClose,
}: {
  busta: Busta;
  titolo: string;
  precedente: Busta | null;
  avvisi: Avviso[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const cambi = precedente ? differenze(precedente, b) : [];
  const gruppi = (Object.keys(NOME_GRUPPO) as Gruppo[]).filter((g) => b.voci.some((v) => gruppoVoce(v) === g));

  async function elimina() {
    if (!window.confirm(`Eliminare «${titolo}»? Puoi ricaricarla dal PDF.`)) return;
    setInCorso(true);
    try {
      const esito = await eliminaBusta(b.mese, b.tipo);
      if (esito.error) return setErrore(esito.error);
      mostraToast({ testo: "Busta eliminata" });
      router.refresh();
      onClose();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setInCorso(false);
    }
  }

  return (
    <Sheet onClose={onClose} area="altro.buste-paga.dettaglio" className="p-5">
      <div className="flex flex-col gap-5">
        <TestataFoglio titolo={titolo} onIndietro={onClose} />

        <section>
          <dl className="flex flex-col divide-y divide-[var(--app-hairline)]">
            {composizione(b)
              .filter((x) => x.importo !== 0)
              .map((x) => (
                <Riga key={x.gruppo} nome={NOME_GRUPPO[x.gruppo]} valore={conSegno(x.importo)} />
              ))}
            <div className="flex items-baseline justify-between gap-3 pt-3">
              <dt className="text-[17px] font-semibold">In banca</dt>
              <dd className="importo text-[26px] leading-none tabular-nums" style={{ fontFamily: "var(--app-serif)" }}>
                {formatCurrency(b.netto)}
              </dd>
            </div>
          </dl>
        </section>

        {avvisi.map((a, i) => (
          <div key={i} className="rounded-[12px] bg-[var(--app-velo)] p-3">
            <p className="text-[15px] font-semibold">{a.titolo}</p>
            <p className="importo text-[15px] text-muted">{a.testo}</p>
          </div>
        ))}

        {precedente && cambi.length > 0 && (
          <section>
            <h3 className="text-[17px] font-semibold">Cosa cambia da {nomeMese(precedente.mese).split(" ")[0]}</h3>
            <dl className="flex flex-col divide-y divide-[var(--app-hairline)]">
              {cambi.map((x) => (
                <Riga key={x.gruppo} nome={NOME_GRUPPO[x.gruppo]} valore={conSegno(x.importo)} />
              ))}
            </dl>
          </section>
        )}

        {b.presenze && <Presenze p={b.presenze} />}

        {b.nota && (
          <section>
            <h3 className="text-[17px] font-semibold">Nota dell&apos;azienda</h3>
            <p className="text-[15px] text-muted">{b.nota}</p>
          </section>
        )}

        <section>
          <h3 className="text-[17px] font-semibold">Ogni riga spiegata</h3>
          <div className="flex flex-col divide-y divide-[var(--app-hairline)]">
            {gruppi.map((g) => (
              <GruppoVoci key={g} gruppo={g} voci={b.voci.filter((v) => gruppoVoce(v) === g)} />
            ))}
          </div>
        </section>

        {errore && (
          <p className="text-sm text-spesa" role="alert">
            {errore}
          </p>
        )}
        <PiedeFoglio>
          <button type="button" className="btn-secondary mr-auto text-spesa" disabled={inCorso} onClick={() => void elimina()}>
            {inCorso ? "Elimino..." : "Elimina"}
          </button>
        </PiedeFoglio>
      </div>
    </Sheet>
  );
}

function Riga({ nome, valore }: { nome: string; valore: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 text-[15px]">
      <dt>{nome}</dt>
      <dd className="importo font-figures">{valore}</dd>
    </div>
  );
}

function Presenze({ p }: { p: NonNullable<Busta["presenze"]> }) {
  const ore = (codici: string[]) => p.assenze.filter((a) => codici.includes(a.codice)).reduce((s, a) => s + a.ore, 0);
  const malattia = p.assenze.filter((a) => a.codice === "MA" || a.codice === "MO").length;
  const altre = p.assenze.filter((a) => !["FE", "RL", "MA", "MO"].includes(a.codice));
  const giorni = (n: number) => `${quantita(n)} ${n === 1 ? "giorno" : "giorni"}`;
  const inOre = (n: number) => `${quantita(n)} ${n === 1 ? "ora" : "ore"}`;
  const righe = [
    ["Giorni lavorati", String(p.giorniLavorati)],
    ore(["FE"]) ? ["Ferie", giorni(ore(["FE"]) / 8)] : null,
    ore(["RL"]) ? ["Permessi", inOre(ore(["RL"]))] : null,
    malattia ? ["Malattia, weekend compresi", giorni(malattia)] : null,
    p.oreStraordinarie ? ["Straordinario", inOre(p.oreStraordinarie)] : null,
    altre.length ? [`Altre assenze (${[...new Set(altre.map((a) => a.codice))].join(", ")})`, giorni(new Set(altre.map((a) => a.giorno)).size)] : null,
  ].filter((r) => r !== null);
  return (
    <section>
      <h3 className="text-[17px] font-semibold">Presenze di {nomeMese(p.mese).split(" ")[0]}</h3>
      <dl className="flex flex-col divide-y divide-[var(--app-hairline)]">
        {righe.map(([nome, valore]) => (
          <div key={nome} className="flex items-baseline justify-between gap-3 py-2 text-[15px]">
            <dt>{nome}</dt>
            <dd className="font-figures">{valore}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function GruppoVoci({ gruppo, voci }: { gruppo: Gruppo; voci: Voce[] }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between text-[15px] font-medium">
        {NOME_GRUPPO[gruppo]}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <ul className="flex flex-col gap-3 pb-3">
        {voci.map((v, i) => {
          const importo = v.competenza ?? (v.trattenuta !== null ? -v.trattenuta : v.base);
          return (
            <li key={`${v.codice}-${i}`}>
              <p className="flex items-baseline justify-between gap-3 text-[15px]">
                <span>{v.descrizione}</span>
                {importo !== null && <span className="importo font-figures shrink-0">{formatCurrency(importo)}</span>}
              </p>
              <p className="text-[13px] text-muted">{spiegaVoce(v) ?? "Voce nuova: Radar non la conosce ancora. Chiedi all'ufficio paghe cosa significa."}</p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
