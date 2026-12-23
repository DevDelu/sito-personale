"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { aggiornaGarmin, collega, scollega, type EsitoGarmin } from "@/app/(private)/oggi/salute/actions";
import type { StatoGarmin } from "@/lib/garmin/queries";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Aprendo Salute si aggiorna da solo se l'ultima lettura ha più di un'ora: il sonno
// della notte arriva quando l'orologio si sincronizza al mattino.
const SOGLIA_MS = 60 * 60 * 1000;

export function Garmin({ garmin }: { garmin: StatoGarmin | null }) {
  const router = useRouter();
  const [chiave, setChiave] = useState("");
  const [prova, setProva] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  const [msg, setMsg] = useState("");
  const [conferma, setConferma] = useState(false);
  const partito = useRef(false);

  async function esegui(fn: () => Promise<EsitoGarmin>, ok: (r: EsitoGarmin) => string) {
    setInCorso(true);
    setMsg("");
    try {
      const r = await fn();
      setMsg(r.error ?? ok(r));
      router.refresh();
      return !r.error;
    } catch {
      setMsg(ERRORE_RETE);
      return false;
    } finally {
      setInCorso(false);
    }
  }

  const connesso = garmin?.stato === "connesso";
  const ultimo = garmin?.ultimo_sync ?? null;
  useEffect(() => {
    if (partito.current || !connesso || (ultimo && Date.now() - Date.parse(ultimo) < SOGLIA_MS)) return;
    partito.current = true;
    aggiornaGarmin()
      .then((r) => (r.error ? setMsg(r.error) : router.refresh()))
      .catch(() => {});
  }, [connesso, ultimo, router]);

  if (connesso) {
    return (
      <div className="flex flex-col gap-3">
        {garmin.prova && <p className={s.sotto}>Stai guardando i dati di una prova, non i tuoi. Scollegando si cancellano.</p>}
        <p className={s.sotto}>
          Collegato.{" "}
          {ultimo
            ? `Ultimo aggiornamento ${new Date(ultimo).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.`
            : "Primo aggiornamento in corso."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={v.secondario} disabled={inCorso} onClick={() => void esegui(aggiornaGarmin, (r) => (r.giorni ? "Aggiornato." : "Garmin non ha ancora dati nuovi."))}>
            {inCorso ? "Un attimo…" : "Aggiorna ora"}
          </button>
          <button
            type="button"
            className={v.secondario}
            disabled={inCorso}
            onClick={() => {
              if (!conferma) return setConferma(true);
              setConferma(false);
              void esegui(scollega, () => "Scollegato.");
            }}
          >
            {conferma ? (garmin.prova ? "Sì, scollega e cancella" : "Sì, scollega") : "Scollega"}
          </button>
        </div>
        {msg && (
          <p role="status" className={s.sotto}>
            {msg}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      autoComplete="off"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await esegui(() => collega(chiave, prova), (r) => (r.giorni ? `Collegato: ${r.giorni} giorni caricati.` : "Collegato, ma Garmin non ha ancora dati."))) setChiave("");
      }}
    >
      {garmin?.stato === "scaduto" && <p className={s.sotto}>La chiave è scaduta o è stata cancellata: creane una nuova e incollala qui.</p>}
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-[15px]">
        <li>
          Apri{" "}
          <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer" className="font-semibold underline">
            Garmin Connect
          </a>{" "}
          dal browser ed entra con l&apos;account dell&apos;orologio.
        </li>
        <li>In Impostazioni, Personal API Key, crea una chiave e copiala: si vede una volta sola.</li>
        <li>Incollala qui sotto.</li>
      </ol>
      <input
        type="password"
        className={v.campo}
        style={{ minHeight: 48 }}
        value={chiave}
        onChange={(e) => setChiave(e.target.value)}
        aria-label="Chiave personale di Garmin"
        placeholder="Chiave personale di Garmin"
        autoComplete="off"
      />
      <label className="flex min-h-11 items-center gap-2 text-[15px]">
        <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={prova} onChange={(e) => setProva(e.target.checked)} />
        È una prova con l&apos;orologio di un&apos;altra persona
      </label>
      <button type="submit" className={`${s.pulsante} justify-center`} style={{ marginTop: 0 }} disabled={inCorso || !chiave.trim()}>
        {inCorso ? "Controllo la chiave…" : "Collega"}
      </button>
      {msg && (
        <p role="status" className={s.sotto}>
          {msg}
        </p>
      )}
    </form>
  );
}
