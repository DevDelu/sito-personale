"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { Categoria } from "@/lib/types";
import type { RegolaConCategoria } from "@/lib/categorization/regole-queries";
import {
  anteprimaStorico,
  applicaAlloStorico,
  attivaRegola,
  creaRegola,
  eliminaRegola,
  spostaRegola,
  type DatiRegola,
} from "@/app/(private)/spese/regole/actions";

const FONTI = [
  { value: "", label: "Tutte le fonti" },
  { value: "intesa", label: "Intesa Sanpaolo" },
  { value: "crypto", label: "Crypto.com" },
  { value: "traderepublic", label: "Trade Republic" },
];
const NOME_FONTE: Record<string, string> = { intesa: "Intesa", crypto: "Crypto.com", traderepublic: "Trade Republic" };

const VUOTA: DatiRegola = { contiene: "", tipo: "spesa", fonte: null, azione: "categoria", categoriaId: null, titolo: "" };

export function RegoleCategorie({ regole, categorie }: { regole: RegolaConCategoria[]; categorie: Categoria[] }) {
  const router = useRouter();
  const [d, setD] = useState<DatiRegola>(VUOTA);
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const [storico, setStorico] = useState<{ id: string; trovati: number } | null>(null);

  const categorieTipo = categorie.filter((c) => d.tipo === "tutti" || c.tipo === d.tipo);

  async function esegui(fn: () => Promise<{ error?: string }>, ok?: string) {
    setInCorso(true);
    const r = await fn();
    setInCorso(false);
    if (r.error) setMsg(r.error);
    else {
      if (ok) setMsg(ok);
      router.refresh();
    }
    return r;
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        className="card flex flex-col gap-4 p-4"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await esegui(() => creaRegola(d), "Regola aggiunta: vale dal prossimo import.");
          if (!r.error) setD({ ...VUOTA, tipo: d.tipo });
        }}
      >
        <h2 className="text-[19px] font-semibold">Nuova regola</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Se la descrizione contiene</span>
          <input
            className="field-input"
            value={d.contiene}
            onChange={(e) => setD({ ...d, contiene: e.target.value })}
            placeholder="Es. esselunga, netflix, autostrade"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Per</span>
            <select
              className="field-input"
              value={d.tipo}
              onChange={(e) => setD({ ...d, tipo: e.target.value as DatiRegola["tipo"], categoriaId: null })}
            >
              <option value="spesa">Uscite</option>
              <option value="entrata">Entrate</option>
              <option value="tutti">Uscite ed entrate</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Da</span>
            <select className="field-input" value={d.fonte ?? ""} onChange={(e) => setD({ ...d, fonte: e.target.value || null })}>
              {FONTI.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Allora</span>
          <select
            className="field-input"
            value={d.azione === "escludi" ? "__escludi" : d.categoriaId ?? ""}
            onChange={(e) =>
              e.target.value === "__escludi"
                ? setD({ ...d, azione: "escludi", categoriaId: null })
                : setD({ ...d, azione: "categoria", categoriaId: e.target.value || null })
            }
          >
            <option value="">Scegli la categoria…</option>
            {categorieTipo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
                {d.tipo === "tutti" ? ` (${c.tipo === "spesa" ? "uscita" : "entrata"})` : ""}
              </option>
            ))}
            <option value="__escludi">Non importarla (es. giroconto)</option>
          </select>
        </label>
        {d.azione === "categoria" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Titolo da usare <span className="font-normal text-muted">(facoltativo, altrimenti la descrizione della banca)</span>
            </span>
            <input className="field-input" value={d.titolo} onChange={(e) => setD({ ...d, titolo: e.target.value })} placeholder="Es. Esselunga" />
          </label>
        )}
        <div className="flex justify-end">
          <button type="submit" className="btn-primary min-h-[44px]" disabled={inCorso}>
            Aggiungi regola
          </button>
        </div>
        {msg && (
          <p className="text-sm text-muted" role="status">
            {msg}
          </p>
        )}
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-[19px] font-semibold">Le tue regole</h2>
        <p className="text-[13px] text-muted">Vale la prima che corrisponde, dall&apos;alto. Se nessuna corrisponde, decidono le regole automatiche.</p>
        {regole.length === 0 && <p className="card p-4 text-sm text-muted">Nessuna regola ancora.</p>}
        <ul className="flex flex-col gap-2">
          {regole.map((r, i) => (
            <li key={r.id} className={`card flex flex-col gap-3 p-3 ${r.attiva ? "" : "opacity-60"}`} data-fb-entita={`regola:${r.id}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-[15px]">
                  Se contiene <b>«{r.contiene}»</b>
                  {r.tipo !== "tutti" && <> · {r.tipo === "spesa" ? "uscite" : "entrate"}</>}
                  {r.fonte && <> · {NOME_FONTE[r.fonte]}</>}
                  {" → "}
                  {r.azione === "escludi" ? <b>non importarla</b> : <b>{r.categoria ?? "categoria eliminata"}</b>}
                  {r.titolo && <span className="text-muted"> · titolo «{r.titolo}»</span>}
                </p>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    aria-label="Sposta su"
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted disabled:opacity-30"
                    disabled={i === 0 || inCorso}
                    onClick={() => void esegui(() => spostaRegola(r.id, "su"))}
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sposta giù"
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted disabled:opacity-30"
                    disabled={i === regole.length - 1 || inCorso}
                    onClick={() => void esegui(() => spostaRegola(r.id, "giu"))}
                  >
                    <ArrowDown className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary min-h-[44px]" disabled={inCorso} onClick={() => void esegui(() => attivaRegola(r.id, !r.attiva))}>
                  {r.attiva ? "Sospendi" : "Riattiva"}
                </button>
                {r.azione === "categoria" && r.attiva && (
                  <button
                    type="button"
                    className="btn-secondary min-h-[44px]"
                    disabled={inCorso}
                    onClick={async () => {
                      setInCorso(true);
                      const a = await anteprimaStorico(r.id);
                      setInCorso(false);
                      if (a.error) setMsg(a.error);
                      else setStorico({ id: r.id, trovati: a.trovati ?? 0 });
                    }}
                  >
                    Applica ai movimenti passati
                  </button>
                )}
                <button type="button" className="btn-secondary min-h-[44px] text-stamp" disabled={inCorso} onClick={() => void esegui(() => eliminaRegola(r.id))}>
                  Elimina
                </button>
              </div>
              {storico?.id === r.id && (
                <div className="rounded-lg bg-surface-hover p-3 text-[15px]">
                  {storico.trovati === 0 ? (
                    <p>Nessun movimento passato da cambiare: sono già tutti in «{r.categoria}».</p>
                  ) : (
                    <>
                      <p>
                        {storico.trovati === 1 ? "1 movimento passato" : `${storico.trovati} movimenti passati`} con «{r.contiene}» nel titolo o nella
                        descrizione passeranno a <b>{r.categoria}</b>. Si può correggere a mano da Spese, Vedi tutti.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn-primary min-h-[44px]"
                          disabled={inCorso}
                          onClick={async () => {
                            const esito = await esegui(() => applicaAlloStorico(r.id));
                            if (!esito.error) setMsg(`Aggiornati ${("aggiornati" in esito && esito.aggiornati) || 0} movimenti.`);
                            setStorico(null);
                          }}
                        >
                          Conferma
                        </button>
                        <button type="button" className="btn-secondary min-h-[44px]" onClick={() => setStorico(null)}>
                          Annulla
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
