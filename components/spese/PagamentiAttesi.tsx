"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { attivaAttesa, creaAttesa, eliminaAttesa, type DatiAttesa } from "@/app/(private)/spese/attesi/actions";
import { ETICHETTA_CADENZA, MESI_CADENZA, type CadenzaAttesa, type PagamentoAtteso, type StatoAttesa } from "@/lib/spese/attesi";

type Suggerimento = { nome: string; contiene: string; importo: number; cadenza: CadenzaAttesa; prossima: string };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const data = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = (iso: string) => data.format(new Date(`${iso}T00:00:00Z`));

const STILE: Record<StatoAttesa["stato"] | "cambiato" | "spento", { testo: string; classe: string }> = {
  pagato: { testo: "Pagato", classe: "bg-entrata/15 text-entrata" },
  cambiato: { testo: "Importo cambiato", classe: "bg-accent/15 text-accent" },
  "in-arrivo": { testo: "In arrivo", classe: "bg-surface-hover text-foreground" },
  "in-ritardo": { testo: "Non trovato", classe: "bg-spesa/15 text-spesa" },
  spento: { testo: "In pausa", classe: "bg-surface-hover text-muted" },
};

function vuota(oggi: string): DatiAttesa {
  return { nome: "", contiene: "", importo: 0, tolleranzaPct: 10, cadenza: "mensile", primaScadenza: oggi };
}

export function PagamentiAttesi({
  oggi,
  righe,
  costoMensile,
  suggerimenti,
}: {
  oggi: string;
  righe: { attesa: PagamentoAtteso; stato: StatoAttesa }[];
  costoMensile: number;
  suggerimenti: Suggerimento[];
}) {
  const router = useRouter();
  const [d, setD] = useState<DatiAttesa>(() => vuota(oggi));
  const [importoTesto, setImportoTesto] = useState("");
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);

  async function esegui(fn: () => Promise<{ error?: string }>, ok?: string) {
    setInCorso(true);
    const r = await fn();
    setInCorso(false);
    if (r.error) setMsg(r.error);
    else {
      setMsg(ok ?? "");
      router.refresh();
    }
    return r;
  }

  function usaSuggerimento(s: Suggerimento) {
    setD({ nome: s.nome, contiene: s.contiene, importo: s.importo, tolleranzaPct: 10, cadenza: s.cadenza, primaScadenza: s.prossima });
    setImportoTesto(String(s.importo).replace(".", ","));
    setMsg("Controlla i campi e salva.");
    document.getElementById("nuova-attesa")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const daGuardare = righe.filter((r) => r.attesa.attivo && (r.stato.stato === "in-ritardo" || (r.stato.stato === "pagato" && r.stato.diversoDi !== null))).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-[13px] text-muted">Al mese, in media</p>
          <p className="text-[26px] font-semibold tabular-nums">
            <span className="importo">{euro.format(costoMensile)}</span>
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[13px] text-muted">Da controllare</p>
          <p className="text-[26px] font-semibold tabular-nums">{daGuardare}</p>
        </div>
      </div>

      {righe.length === 0 ? (
        <p className="card p-4 text-[15px] text-muted">
          Nessun pagamento atteso. Aggiungi luce, gas, telefono, abbonamenti: Radar ti dice se sono passati, se mancano o se sono
          cambiati.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {righe.map(({ attesa: a, stato: s }) => {
            const chiave = !a.attivo ? "spento" : s.stato === "pagato" && s.diversoDi !== null ? "cambiato" : s.stato;
            return (
              <li key={a.id} className="card flex flex-col gap-2 p-4" data-fb-entita={`pagamento-atteso:${a.id}`}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px] font-semibold">{a.nome}</p>
                    <p className="text-[13px] text-muted">
                      {ETICHETTA_CADENZA[a.cadenza]} · <span className="importo">{euro.format(a.importo)}</span> · cerca «{a.contiene}»
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ${STILE[chiave].classe}`}>{STILE[chiave].testo}</span>
                </div>
                {a.attivo && (
                  <p className="text-[15px]">
                    {s.stato === "pagato" ? (
                      <>
                        Pagato il {fmt(s.movimento.data)} (<span className="importo">{euro.format(s.movimento.importo)}</span>
                        {s.diversoDi !== null && (
                          <>
                            , <span className="importo">{s.diversoDi > 0 ? "+" : "−"}{euro.format(Math.abs(s.diversoDi))}</span> rispetto al
                            solito
                          </>
                        )}
                        ). Prossimo verso il {fmt(s.prossima)}.
                      </>
                    ) : s.stato === "in-arrivo" ? (
                      <>{s.giorni === 0 ? `Scade oggi (${fmt(s.scadenza)}).` : `Scade il ${fmt(s.scadenza)}, tra ${s.giorni} ${s.giorni === 1 ? "giorno" : "giorni"}.`}</>
                    ) : (
                      <>
                        Scadeva il {fmt(s.scadenza)}: nessun movimento trovato da {s.giorni} giorni. Hai caricato gli ultimi estratti?
                      </>
                    )}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={inCorso}
                    className="btn-secondary min-h-11 !px-3"
                    onClick={() => esegui(() => attivaAttesa(a.id, !a.attivo))}
                  >
                    {a.attivo ? "Metti in pausa" : "Riattiva"}
                  </button>
                  <button
                    type="button"
                    disabled={inCorso}
                    className="btn-secondary min-h-11 !px-3 text-spesa"
                    onClick={() => {
                      if (window.confirm(`Eliminare «${a.nome}»? I movimenti restano.`)) esegui(() => eliminaAttesa(a.id));
                    }}
                  >
                    Elimina
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {suggerimenti.length > 0 && (
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-[19px] font-semibold">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" /> Trovati nei tuoi movimenti
          </h2>
          <p className="text-[13px] text-muted">Uscite che si ripetono e non hai ancora tra gli attesi.</p>
          <ul className="flex flex-col divide-y divide-border">
            {suggerimenti.slice(0, 8).map((s) => (
              <li key={s.contiene} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{s.nome}</p>
                  <p className="text-[13px] text-muted">
                    {ETICHETTA_CADENZA[s.cadenza]} · <span className="importo">{euro.format(s.importo)}</span>
                  </p>
                </div>
                <button type="button" className="btn-secondary min-h-11 !px-3" onClick={() => usaSuggerimento(s)}>
                  Aggiungi
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form
        id="nuova-attesa"
        className="card flex flex-col gap-4 p-4"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          const importo = Number(importoTesto.replace(",", "."));
          const r = await esegui(() => creaAttesa({ ...d, importo }), "Aggiunto.");
          if (!r.error) {
            setD(vuota(oggi));
            setImportoTesto("");
          }
        }}
      >
        <h2 className="text-[19px] font-semibold">Nuovo pagamento atteso</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Nome</span>
          <input className="field-input" value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} placeholder="Es. Luce, Telefono, Netflix" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Nel movimento compare</span>
          <input className="field-input" value={d.contiene} onChange={(e) => setD({ ...d, contiene: e.target.value })} placeholder="Es. enel, iliad, netflix" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Importo (€)</span>
            <input className="field-input" inputMode="decimal" value={importoTesto} onChange={(e) => setImportoTesto(e.target.value)} placeholder="0,00" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Ogni</span>
            <select className="field-input" value={d.cadenza} onChange={(e) => setD({ ...d, cadenza: e.target.value as CadenzaAttesa })}>
              {(Object.keys(MESI_CADENZA) as CadenzaAttesa[]).map((c) => (
                <option key={c} value={c}>
                  {ETICHETTA_CADENZA[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Una scadenza</span>
            <input className="field-input" type="date" value={d.primaScadenza} onChange={(e) => setD({ ...d, primaScadenza: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Tolleranza importo</span>
            <select className="field-input" value={d.tolleranzaPct} onChange={(e) => setD({ ...d, tolleranzaPct: Number(e.target.value) })}>
              {[0, 5, 10, 20, 50].map((t) => (
                <option key={t} value={t}>
                  {t}%
                </option>
              ))}
            </select>
          </label>
        </div>
        {msg && (
          <p role="status" className="text-[15px] text-muted">
            {msg}
          </p>
        )}
        <button type="submit" className="btn-primary min-h-11 self-end" disabled={inCorso}>
          Salva
        </button>
      </form>
    </div>
  );
}
