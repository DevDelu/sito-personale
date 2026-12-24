"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, CircleCheck, FileUp, TriangleAlert } from "lucide-react";
import { confermaBuste } from "@/app/(private)/altro/buste-paga/actions";
import { BarraConferma } from "@/components/ui/Comandi";
import { SegmentedPicker } from "@/components/ui/SegmentedControl";
import { controllaTutte, mesiMancanti, nomeMese, ordina } from "@/lib/buste-paga/controlli";
import { leggiPdf } from "@/lib/buste-paga/leggi-pdf";
import type { Busta } from "@/lib/buste-paga/tipi";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import { formatCurrency } from "@/lib/spese-utils";
import { mostraToast } from "@/lib/toast/bus";
import { DettaglioBusta } from "./DettaglioBusta";

type Lettura = { file: string; busta: Busta | null; errore: string | null };

export const chiave = (b: Pick<Busta, "mese" | "tipo">) => `${b.mese}|${b.tipo}`;
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function titoloBusta(b: Pick<Busta, "mese" | "tipo">): string {
  if (b.tipo === "tredicesima") return `Tredicesima ${b.mese.slice(0, 4)}`;
  return maiuscola(nomeMese(b.mese)) + (b.tipo === "aggiuntiva" ? " (aggiuntiva)" : "");
}

const decimali = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

export function BustePaga({ buste }: { buste: Busta[] }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [letture, setLetture] = useState<Lettura[]>([]);
  const [fase, setFase] = useState<"ferma" | "leggo" | "salvo">("ferma");
  const [errore, setErrore] = useState<string | null>(null);
  const [annoScelto, setAnnoScelto] = useState<string | null>(null);
  const [aperta, setAperta] = useState<string | null>(null);

  const ordinate = useMemo(() => ordina(buste), [buste]);
  const avvisi = useMemo(() => controllaTutte(buste), [buste]);
  const mancanti = useMemo(() => mesiMancanti(buste), [buste]);
  const anni = [...new Set(ordinate.map((b) => b.mese.slice(0, 4)))];
  const anno = annoScelto && anni.includes(annoScelto) ? annoScelto : anni.at(-1);
  const delAnno = ordinate.filter((b) => b.mese.startsWith(anno ?? "-")).reverse();
  const massimo = Math.max(1, ...delAnno.map((b) => b.netto));
  const ultima = ordinate.at(-1);
  const conTfr = ordinate.findLast((b) => b.tfr);
  const importanti = avvisi.filter((a) => a.livello !== "nota");
  const note = avvisi.filter((a) => a.livello === "nota");
  const bustaAperta = ordinate.find((b) => chiave(b) === aperta);
  const lette = letture.flatMap((l) => (l.busta ? [l.busta] : []));

  async function leggi(file: File[]) {
    if (!file.length) return;
    setErrore(null);
    setFase("leggo");
    // Due file dello stesso mese: vale quello emesso dopo.
    const perMese = new Map<string, Lettura>();
    const falliti: Lettura[] = [];
    for (const f of file) {
      try {
        const busta = await leggiPdf(f);
        const gia = perMese.get(chiave(busta))?.busta;
        if (!gia || (busta.emessaIl ?? "") >= (gia.emessaIl ?? "")) perMese.set(chiave(busta), { file: f.name, busta, errore: null });
      } catch (e) {
        falliti.push({ file: f.name, busta: null, errore: e instanceof Error && e.message.length < 90 ? e.message : "PDF non leggibile." });
      }
    }
    const buone = ordina([...perMese.values()].flatMap((l) => (l.busta ? [l.busta] : []))).map((b) => perMese.get(chiave(b))!);
    setLetture([...falliti, ...buone]);
    setFase("ferma");
  }

  async function conferma() {
    setFase("salvo");
    setErrore(null);
    try {
      const esito = await confermaBuste(lette);
      if (esito.error) return setErrore(esito.error);
      mostraToast({ testo: lette.length === 1 ? "Busta salvata" : `${lette.length} buste salvate` });
      setLetture([]);
      setAnnoScelto(null);
      router.refresh();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setFase("ferma");
    }
  }

  const sceltaFile = (
    <input
      ref={campo}
      type="file"
      accept="application/pdf,.pdf"
      multiple
      hidden
      aria-label="Scegli le buste paga in PDF"
      onChange={(e) => {
        const file = [...(e.target.files ?? [])];
        e.target.value = "";
        void leggi(file);
      }}
    />
  );

  if (letture.length > 0) {
    return (
      <div className="flex flex-col gap-4 pb-20 md:pb-0" data-fb-area="altro.buste-paga.carica">
        <p className="text-[15px] text-muted">
          {lette.length === 0 ? "Nessuna busta letta." : `Ho letto ${lette.length === 1 ? "una busta" : `${lette.length} buste`}. Controlla e conferma.`}
        </p>
        <ul className="card flex flex-col divide-y divide-[var(--app-hairline)] px-4">
          {letture.map((l) => (
            <li key={l.busta ? chiave(l.busta) : l.file} className="flex min-h-[52px] items-center gap-3 py-2">
              {l.busta ? (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px]">{titoloBusta(l.busta)}</span>
                    {buste.some((b) => chiave(b) === chiave(l.busta!)) && <span className="block text-[13px] text-muted">Sostituisce quella già salvata</span>}
                  </span>
                  <span className="importo font-figures text-[15px]">{formatCurrency(l.busta.netto)}</span>
                </>
              ) : (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{l.file}</span>
                  <span className="block text-[13px] text-spesa">{l.errore}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        {errore && (
          <p className="text-sm text-spesa" role="alert">
            {errore}
          </p>
        )}
        <BarraConferma>
          <button type="button" className="btn-secondary" disabled={fase === "salvo"} onClick={() => setLetture([])}>
            Annulla
          </button>
          {lette.length > 0 && (
            <button type="button" className="btn-primary" disabled={fase === "salvo"} onClick={() => void conferma()}>
              {fase === "salvo" ? "Salvataggio..." : "Conferma"}
            </button>
          )}
        </BarraConferma>
      </div>
    );
  }

  return (
    <>
      {ultima && (
        <section data-fb-area="altro.buste-paga.riepilogo" className="grid grid-cols-3 gap-3" aria-label="Situazione all'ultima busta">
          <Riquadro nome="Ferie" valore={ultima.ferie ? decimali(ultima.ferie.saldo) : "–"} sotto="giorni rimasti" />
          <Riquadro nome="Permessi" valore={ultima.permessi ? decimali(ultima.permessi.saldo) : "–"} sotto="ore rimaste" />
          <Riquadro
            nome="TFR"
            valore={conTfr?.tfr ? Math.round(conTfr.tfr.fondo + conTfr.tfr.rivalutazione - conTfr.tfr.imposta + conTfr.tfr.quotaAnno).toLocaleString("it-IT") : "–"}
            sotto="euro maturati"
            importo
          />
        </section>
      )}

      {ultima && (
        <section data-fb-area="altro.buste-paga.avvisi" className="card flex flex-col gap-3 p-4">
          <h2 className="flex items-center gap-2 text-[19px]">
            {importanti.length ? (
              <TriangleAlert className="h-5 w-5 shrink-0 text-spesa" aria-hidden="true" />
            ) : (
              <CircleCheck className="h-5 w-5 shrink-0 text-entrata" aria-hidden="true" />
            )}
            {importanti.length ? "Da guardare" : "I conti tornano"}
          </h2>
          {importanti.map((a, i) => (
            <Avviso key={i} titolo={a.titolo} testo={a.testo} quando={titoloBusta(a)} />
          ))}
          {mancanti.length > 0 && <p className="text-[15px] text-muted">Mancano: {mancanti.map(nomeMese).join(", ")}.</p>}
          {note.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-[15px] font-medium text-accent">
                {note.length === 1 ? "Una piccola nota" : `${note.length} piccole note`}
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <div className="flex flex-col gap-3 pt-1">
                {note.map((a, i) => (
                  <Avviso key={i} titolo={a.titolo} testo={a.testo} quando={titoloBusta(a)} />
                ))}
              </div>
            </details>
          )}
        </section>
      )}

      <section data-fb-area="altro.buste-paga.carica" className={`card flex flex-col gap-3 p-4 ${ultima ? "order-last" : ""}`}>
        {!ultima && <h2 className="text-[19px]">Carica le tue buste paga</h2>}
        <p className="text-[15px] text-muted">
          Anche tutte insieme, in PDF. Il file resta sul tuo dispositivo: Radar salva solo importi e presenze, mai IBAN o codice fiscale.
        </p>
        {sceltaFile}
        <button type="button" className="btn-secondary min-h-11 justify-center" disabled={fase === "leggo"} onClick={() => campo.current?.click()}>
          <FileUp className="h-5 w-5" aria-hidden="true" />
          {fase === "leggo" ? "Leggo i PDF..." : "Scegli i PDF"}
        </button>
      </section>

      {anno && (
        <section data-fb-area="altro.buste-paga.elenco" className="flex flex-col gap-3">
          {anni.length > 1 && <SegmentedPicker label="Anno" items={anni.map((a) => ({ value: a, label: a }))} value={anno} onChange={setAnnoScelto} />}
          <p className="px-1 text-[15px] text-muted">
            Arrivati in banca nel {anno}: <span className="importo font-semibold text-foreground">{formatCurrency(delAnno.reduce((s, b) => s + b.netto, 0))}</span>
          </p>
          <ul className="card flex flex-col divide-y divide-[var(--app-hairline)] overflow-hidden">
            {delAnno.map((b) => (
              <li key={chiave(b)}>
                <button type="button" onClick={() => setAperta(chiave(b))} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-hover">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[17px]">{b.tipo === "mensile" ? maiuscola(nomeMese(b.mese).split(" ")[0]) : titoloBusta(b).replace(` ${anno}`, "")}</span>
                      <span className="importo font-figures text-[17px]">{formatCurrency(b.netto)}</span>
                    </span>
                    <span className="importo mt-1.5 block h-1.5 rounded-full bg-[var(--app-velo)]" aria-hidden="true">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${(b.netto / massimo) * 100}%` }} />
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {bustaAperta && (
        <DettaglioBusta
          busta={bustaAperta}
          titolo={titoloBusta(bustaAperta)}
          precedente={bustaAperta.tipo === "mensile" ? (ordinate.findLast((b) => b.tipo === "mensile" && b.mese < bustaAperta.mese) ?? null) : null}
          avvisi={avvisi.filter((a) => chiave(a) === chiave(bustaAperta))}
          onClose={() => setAperta(null)}
        />
      )}
    </>
  );
}

function Riquadro({ nome, valore, sotto, importo = false }: { nome: string; valore: string; sotto: string; importo?: boolean }) {
  return (
    <div className="card flex flex-col gap-0.5 p-3">
      <p className="text-[13px] text-muted">{nome}</p>
      <p className={`text-[24px] leading-tight tabular-nums ${importo ? "importo" : ""}`} style={{ fontFamily: "var(--app-serif)" }}>
        {valore}
      </p>
      <p className="text-[13px] text-muted">{sotto}</p>
    </div>
  );
}

function Avviso({ titolo, testo, quando }: { titolo: string; testo: string; quando: string }) {
  return (
    <div>
      <p className="text-[15px] font-semibold">{titolo}</p>
      <p className="text-[15px] text-muted">
        {quando}. <span className="importo">{testo}</span>
      </p>
    </div>
  );
}
