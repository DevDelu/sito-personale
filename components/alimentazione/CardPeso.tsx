"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Scale, Trash2 } from "lucide-react";
import { aggiungiPeso } from "@/app/(private)/alimentazione/actions";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { leggiPeso } from "@/lib/alimentazione/peso";
import type { PesoCorporeo } from "@/lib/alimentazione/types";
import { tocca } from "@/lib/haptics";
import { messaggioErrore } from "@/lib/messaggio-errore";
import { mostraToast } from "@/lib/toast/bus";
import s from "@/components/oggi/giornata.module.css";
import c from "./card-peso.module.css";

const kg = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: 1 });
const formato = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const giornoDi = (iso: string) => formato.format(new Date(`${iso}T00:00:00Z`));

// Tutto il peso in una card: l'ultimo, l'andamento, il campo per segnarlo e le
// pesate passate. `pesi` arriva dal più recente.
export function CardPeso({ pesi, oggi }: { pesi: PesoCorporeo[]; oggi: string }) {
  const router = useRouter();
  const [testo, setTesto] = useState("");
  const [data, setData] = useState(oggi);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvo, avvia] = useTransition();
  const [aperto, setAperto] = useState(false);
  const [daTogliere, setDaTogliere] = useState<PesoCorporeo | null>(null);
  const [tolgo, setTolgo] = useState(false);
  const [erroreTogli, setErroreTogli] = useState<string | null>(null);

  const ultimo = pesi[0];
  const prima = pesi[1];
  const diff = ultimo && prima ? Math.round((ultimo.peso_kg - prima.peso_kg) * 10) / 10 : null;

  function salva(e: React.FormEvent) {
    e.preventDefault();
    if (salvo) return;
    const peso = leggiPeso(testo);
    if (peso === null) {
      setErrore("Scrivi il peso in kg, per esempio 72,4.");
      return;
    }
    setErrore(null);
    tocca();
    avvia(async () => {
      const dati = new FormData();
      dati.set("peso_kg", String(peso));
      dati.set("data", data);
      try {
        const esito = await aggiungiPeso(undefined, dati);
        if (esito?.error) {
          setErrore(esito.error);
          return;
        }
      } catch {
        setErrore("Connessione persa. Riprova: la stessa data non crea doppioni.");
        return;
      }
      setTesto("");
      setData(oggi);
      mostraToast({ testo: `Peso registrato: ${kg(peso)} kg` });
    });
  }

  async function togli() {
    if (!daTogliere) return;
    setTolgo(true);
    setErroreTogli(null);
    try {
      const res = await fetch(`/api/alimentazione/peso/${daTogliere.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Errore durante l'eliminazione.");
      setDaTogliere(null);
      router.refresh();
      mostraToast({ testo: "Peso eliminato" });
    } catch (e) {
      setErroreTogli(messaggioErrore(e));
    } finally {
      setTolgo(false);
    }
  }

  return (
    <>
      <section id="peso" data-fb-area="alimentazione.overview.peso" className={`${s.card} ${s.entra} ${c.card}`} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
        <div className={s.cardTesta} style={{ marginBottom: 0 }}>
          <span className={s.icona}>
            <Scale size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className={s.cardTitolo}>Peso</h2>
            <p className={s.cardSotto}>{ultimo ? `Ultima pesata: ${giornoDi(ultimo.data)}` : "Ancora nessuna pesata"}</p>
          </div>
        </div>

        {ultimo && (
          <div className={c.valori}>
            <div>
              <div className={s.valore} style={{ fontSize: 40, marginTop: 0 }}>
                {kg(ultimo.peso_kg)} <small>kg</small>
              </div>
              {diff !== null && (
                <p className={s.sotto}>{diff === 0 ? "come la volta prima" : `${diff > 0 ? "+" : "−"}${kg(Math.abs(diff))} kg dalla volta prima`}</p>
              )}
            </div>
            <Andamento pesi={pesi.slice(0, 12).reverse()} />
          </div>
        )}

        <form onSubmit={salva} className={c.modulo}>
          <label className={c.campo}>
            <span className="sr-only">Peso in kg</span>
            {/* type="text": con "number" la virgola della tastiera italiana svuotava il campo. */}
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={ultimo ? kg(ultimo.peso_kg) : "72,4"}
              value={testo}
              aria-invalid={errore !== null}
              onChange={(e) => {
                setTesto(e.target.value.replace(/[^\d.,]/g, ""));
                setErrore(null);
              }}
            />
            <span aria-hidden="true">kg</span>
          </label>
          <input type="date" aria-label="Giorno della pesata" value={data} max={oggi} required onChange={(e) => setData(e.target.value)} className={c.data} />
          <button type="submit" disabled={salvo || !testo} className="btn-primary min-h-[48px]">
            {salvo ? "Salvo..." : "Salva"}
          </button>
        </form>
        {errore && (
          <p className="text-[15px] text-spesa" role="alert">
            {errore}
          </p>
        )}

        {pesi.length > 0 && (
          <div>
            <button type="button" className={c.apri} aria-expanded={aperto} onClick={() => setAperto((v) => !v)}>
              Tutte le pesate ({pesi.length})
              <ChevronDown size={18} aria-hidden="true" />
            </button>
            {aperto && (
              <ul className={c.elenco}>
                {pesi.map((p) => (
                  <li key={p.id} data-fb-entita={`peso:${p.id}`}>
                    <span className="min-w-0 flex-1">
                      <b>{kg(p.peso_kg)} kg</b>
                      <span className={s.sotto}>
                        {giornoDi(p.data)}
                        {p.note ? ` · ${p.note}` : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Elimina la pesata del ${giornoDi(p.data)}`}
                      onClick={() => {
                        setErroreTogli(null);
                        setDaTogliere(p);
                      }}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      {daTogliere && (
        <DeleteConfirmDialog
          titolo={`${kg(daTogliere.peso_kg)} kg (${giornoDi(daTogliere.data)})`}
          pending={tolgo}
          onConfirm={togli}
          error={erroreTogli}
          onCancel={() => setDaTogliere(null)}
          title="Eliminare questo peso?"
        />
      )}
    </>
  );
}

// Lineetta delle ultime pesate, senza assi: i numeri stanno nell'elenco.
function Andamento({ pesi }: { pesi: PesoCorporeo[] }) {
  if (pesi.length < 2) return null;
  const valori = pesi.map((p) => p.peso_kg);
  const min = Math.min(...valori);
  const ampiezza = Math.max(...valori) - min || 1;
  const punti = valori.map((v, i) => [6 + (i / (valori.length - 1)) * 128, 50 - ((v - min) / ampiezza) * 40] as const);
  const [x, y] = punti[punti.length - 1];
  return (
    <svg viewBox="0 0 140 60" className={c.linea} role="img" aria-label={`Andamento: ${valori.map(kg).join(", ")} kg`}>
      <polyline points={punti.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--c)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x} cy={y} r="4.5" fill="var(--c)" />
    </svg>
  );
}
