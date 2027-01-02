"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useSessionAudio } from "@/hooks/useSessionAudio";
import { useSerieDaSalvare } from "@/hooks/useSerieDaSalvare";
import { useWakeLock } from "@/hooks/useWakeLock";
import { eliminaSessione } from "@/app/(private)/allenamenti/actions";
import { Sheet } from "@/components/ui/Sheet";
import { TestataFoglio } from "@/components/ui/Comandi";
import { consigliDelPasso, consiglioInPausa, figuraDi, type Consiglio, type SerieFatta } from "@/lib/allenamento/consigli";
import {
  getCountdownSecondsServerSnapshot,
  getCountdownSecondsSnapshot,
  setCountdownSeconds,
  subscribeCountdownSeconds,
} from "@/lib/allenamento/countdown-prefs";
import { beepDaSuonare } from "@/lib/allenamento/countdown";
import { dimenticaInizio, leggiInizio, segnaInizio } from "@/lib/allenamento/inizio-sessione";
import { blocchiDi, creaPassi, obiettivo, passoDaRiprendere, type Passo, type PassoEsercizio } from "@/lib/allenamento/passi";
import { superaRecord } from "@/lib/allenamento/record";
import { conRitmo, leggiRitmo, ricordaRitmo, type RitmoCorda } from "@/lib/allenamento/ritmo-corda";
import { setSessionNavGuard } from "@/lib/allenamento/session-guard";
import { parla, zitto } from "@/lib/allenamento/voce-trainer";
import { decimaleSalvabile, leggiDecimale, scriviDecimale } from "@/lib/numeri/decimale";
import { tocca } from "@/lib/haptics";
import type { StoricoEsercizio } from "@/lib/allenamento/queries";
import type { Scheda, SchedaEsercizioConNome, Sessione, SessioneLog } from "@/lib/allenamento/types";
import { ConsigliEsercizio } from "./ConsigliEsercizio";
import { Figura } from "./Figura";
import { FineSessione } from "./FineSessione";
import { PrimaDiIniziare } from "./PrimaDiIniziare";
import s from "./guidata.module.css";

const TRA_ESERCIZI_SEC = 5;
const CONSIGLIO_OGNI_MS = 8000;
const CONSIGLIO_MEDITAZIONE_MS = 20000;
const CONSIGLI_A_VOCE = 3;
const AGGIUNTA_PAUSA_SEC = 15;

// Il tempo si misura su un orario di fine, non contando gli scatti: iOS rallenta i timer.
// `pausa` = millisecondi rimasti quando è fermo.
type Orologio = { fase: "preparazione" | "lavoro"; fine: number; tot: number; pausa: number | null };

const mmss = (sec: number) => (sec < 60 ? String(sec) : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`);
const dataBreve = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

// L'allenamento guidato: un passo alla volta con figura, tempo e consigli del trainer.
// Ogni serie si salva subito (useSerieDaSalvare); la scheda è lo snapshot della sessione.
export function SessioneGuidata({
  sessione,
  scheda,
  righe: righeScheda,
  logEsistenti,
  storico,
}: {
  sessione: Sessione;
  scheda: Scheda;
  righe: SchedaEsercizioConNome[];
  logEsistenti: SessioneLog[];
  storico: Record<string, StoricoEsercizio>;
}) {
  const router = useRouter();
  const audio = useSessionAudio();
  const { salva, sincronizza, nonSalvate, inCoda } = useSerieDaSalvare(sessione.id);
  const preparazione = useSyncExternalStore(subscribeCountdownSeconds, getCountdownSecondsSnapshot, getCountdownSecondsServerSnapshot);
  const tipo = scheda.tipo ?? "allenamento";
  const medita = tipo === "meditazione";

  const [ritmo, setRitmo] = useState<RitmoCorda>("ripartenza");
  const righe = useMemo(() => conRitmo(righeScheda, ritmo), [righeScheda, ritmo]);
  const passi = useMemo(() => creaPassi(righe), [righe]);

  const [vista, setVista] = useState<"prima" | "live" | "fine">("prima");
  const [indice, setIndice] = useState(() => passoDaRiprendere(passi, logEsistenti));
  const [fatte, setFatte] = useState<SerieFatta[]>(() => serieDaLog(logEsistenti, righeScheda));
  const [orologio, setOrologio] = useState<Orologio | null>(null);
  const [restano, setRestano] = useState(0);
  const [rip, setRip] = useState(0);
  const [pesi, setPesi] = useState<Record<string, string>>({});
  const [nConsiglio, setNConsiglio] = useState(0);
  const [record, setRecord] = useState<string | null>(null);
  const [foglio, setFoglio] = useState<"consigli" | "esci" | null>(null);
  const [erroreUscita, setErroreUscita] = useState<string | null>(null);
  const inizio = useRef<number | null>(null);
  const inizioPasso = useRef(0);
  const ultimoSecondo = useRef(0);
  const respiro = useRef("");
  const idPasso = useRef(new Map<number, string>());

  const wakeLock = useWakeLock(vista === "live");
  const passo: Passo | undefined = passi[indice];
  const ripresa = indice > 0;

  // Dal telefono, dopo il primo render: ritmo scelto e serie ancora in coda, che il
  // server non conosce ma sono fatte.
  const daTelefono = useEffectEvent(() => {
    const scelto = leggiRitmo();
    setRitmo(scelto);
    inizio.current = leggiInizio(sessione.id, () => window.localStorage);
    const salvate = new Set(logEsistenti.map((l) => l.id));
    const tutte = [...logEsistenti, ...inCoda().filter((c) => !salvate.has(c.id))];
    setFatte(serieDaLog(tutte, righeScheda));
    const da = passoDaRiprendere(passi, tutte);
    setIndice(da);
    if (da >= passi.length && tutte.length > 0) setVista("fine");
  });
  useEffect(() => {
    void Promise.resolve().then(() => daTelefono());
    return zitto;
  }, []);

  // Con l'allenamento in corso un link della navigazione chiede prima conferma.
  const chiediUscita = useEffectEvent(() => apriFoglio("esci"));
  useEffect(() => {
    if (vista !== "live") return;
    setSessionNavGuard(() => chiediUscita());
    return () => setSessionNavGuard(null);
  }, [vista]);

  const consigli = passo ? consigliDelPasso(passo) : [];
  const dopo = passi.slice(indice + 1).find((p): p is PassoEsercizio => p.tipo !== "riposo") ?? null;

  function dì(c: Consiglio | undefined, prima = "") {
    if (c || prima) parla(`${prima}${c?.testo ?? ""}`, medita);
  }

  // `serie` = quelle fatte fin qui, compresa quella appena registrata.
  function vaiA(n: number, serie = fatte, primaVolta = false) {
    const p = passi[n];
    zitto();
    if (!p) {
      setOrologio(null);
      setIndice(passi.length);
      setVista("fine");
      suonaFine();
      return;
    }
    const ora = Date.now();
    inizioPasso.current = ora;
    ultimoSecondo.current = 0;
    setNConsiglio(0);
    setIndice(n);
    if (p.tipo !== "riposo") setRecord(null);
    if (p.tipo === "rip") {
      const passata = serie.findLast((f) => f.rigaId === p.riga.id)?.rip ?? storico[p.riga.esercizio_id]?.serie.find((x) => x.rip_effettive)?.rip_effettive;
      const { target_rip_min: min, target_rip_max: max } = p.riga;
      setRip(passata != null && serie.some((f) => f.rigaId === p.riga.id) ? passata : Math.min(max ?? 99, Math.max(min ?? 0, passata ?? min ?? max ?? 8)));
      setOrologio(null);
    } else {
      const subito = p.tipo === "riposo" || (!primaVolta && (medita || passi[n - 1]?.tipo === "riposo"));
      const tot = subito ? p.sec : primaVolta ? preparazione : TRA_ESERCIZI_SEC;
      setOrologio({ fase: subito ? "lavoro" : "preparazione", fine: ora + tot * 1000, tot, pausa: null });
      setRestano(tot);
    }
    if (p.tipo === "riposo") {
      const poi = passi.slice(n + 1).find((x): x is PassoEsercizio => x.tipo !== "riposo") ?? null;
      dì(consiglioInPausa(p, serie, poi, righe), poi ? `Pausa. Dopo, ${poi.riga.esercizio_nome}. ` : "Pausa. ");
    } else {
      dì(consigliDelPasso(p)[0], `${p.riga.esercizio_nome}${p.lato ? `, lato ${p.lato}` : ""}. `);
    }
  }

  function suonaFine() {
    if (medita) audio.tono(396, 4, 0.16);
    else audio.finish();
  }

  function registra(p: PassoEsercizio, n: number, valori: { rip?: number; peso?: number | null }): SerieFatta[] {
    const id = idPasso.current.get(n) ?? crypto.randomUUID();
    idPasso.current.set(n, id);
    const log = {
      rip_effettive: valori.rip ?? null,
      peso_effettivo: valori.peso ?? null,
      tempo_effettivo_sec: p.tipo === "tempo" ? p.sec : null,
    };
    salva({ id, scheda_esercizio_id: p.riga.id, ...log });
    const massimo = storico[p.riga.esercizio_id]?.massimo ?? null;
    if (superaRecord(p.riga.tipo_metrica, log, massimo) && p.tipo === "rip") setRecord(p.riga.esercizio_nome);
    const nuova = { rigaId: p.riga.id, nome: p.riga.esercizio_nome, giro: p.giro, rip: log.rip_effettive };
    const tutte = [...fatte.filter((f) => p.lato !== null || f.rigaId !== p.riga.id || f.giro !== p.giro), nuova];
    setFatte(tutte);
    return tutte;
  }

  // Ogni 200 ms: secondi rimasti, suoni, consiglio di turno, fine del tempo.
  const scatto = useEffectEvent(() => {
    if (!passo || orologio?.pausa != null) return;
    const ora = Date.now();
    if (medita && passo.tipo !== "riposo" && figuraDi(passo.riga.esercizio_nome) === "mrespiro") {
      // Stesso orologio della figura: 4 secondi dentro, 6 fuori.
      const fase = (performance.now() / 1000) % 10 < 4 ? "dentro" : "fuori";
      if (fase !== respiro.current) {
        respiro.current = fase;
        audio.tono(fase === "dentro" ? 330 : 247, 1.6, 0.07);
      }
    }
    if (consigli.length > 0) {
      const n = Math.floor((ora - inizioPasso.current) / (medita ? CONSIGLIO_MEDITAZIONE_MS : CONSIGLIO_OGNI_MS));
      if (n !== nConsiglio) {
        setNConsiglio(n);
        if (n > 0 && n < Math.min(CONSIGLI_A_VOCE, consigli.length)) dì(consigli[n]);
      }
    }
    if (!orologio) return;
    const secondi = Math.max(0, Math.ceil((orologio.fine - ora) / 1000));
    if (secondi !== restano) setRestano(secondi);
    if (secondi > 0) {
      if (!medita && ultimoSecondo.current > 0) beepDaSuonare(ultimoSecondo.current, secondi, 3).forEach(() => audio.tick());
      ultimoSecondo.current = secondi;
      return;
    }
    suonaFine();
    if (orologio.fase === "preparazione" && passo.tipo === "tempo") {
      ultimoSecondo.current = 0;
      setOrologio({ fase: "lavoro", fine: ora + passo.sec * 1000, tot: passo.sec, pausa: null });
      setRestano(passo.sec);
      return;
    }
    vaiA(indice + 1, passo.tipo === "tempo" ? registra(passo, indice, {}) : fatte);
  });
  useEffect(() => {
    if (vista !== "live" || foglio) return;
    const t = window.setInterval(() => scatto(), 200);
    return () => window.clearInterval(t);
  }, [vista, foglio]);

  function ferma() {
    zitto();
    setOrologio((o) => (o && o.pausa === null ? { ...o, pausa: o.fine - Date.now() } : o));
  }
  function riparti() {
    setOrologio((o) => (o && o.pausa !== null ? { ...o, fine: Date.now() + o.pausa, pausa: null } : o));
  }
  function apriFoglio(quale: "consigli" | "esci") {
    setErroreUscita(null);
    ferma();
    setFoglio(quale);
  }
  function chiudiFoglio() {
    setFoglio(null);
    riparti();
  }

  function inizia() {
    // Suoni e schermo acceso si sbloccano solo dentro il tocco (iOS).
    audio.unlock();
    void wakeLock.requestNow();
    inizio.current = segnaInizio(sessione.id, () => window.localStorage, ripresa);
    if (passi.length === 0) return setVista("fine");
    setVista("live");
    vaiA(Math.min(indice, passi.length - 1), fatte, true);
  }

  const pesoDi = (r: SchedaEsercizioConNome) =>
    pesi[r.id] ?? testoPeso(storico[r.esercizio_id]?.serie.find((x) => x.peso_effettivo)?.peso_effettivo ?? r.target_peso);

  function fatto(p: PassoEsercizio) {
    tocca();
    const serie = registra(p, indice, { rip, peso: p.riga.tipo_metrica === "serie_rip_peso" ? leggiDecimale(pesoDi(p.riga)) : null });
    vaiA(indice + 1, serie);
  }

  async function butta() {
    try {
      const res = await eliminaSessione(sessione.id);
      if (res?.error) throw new Error(res.error);
      dimenticaInizio(sessione.id, () => window.localStorage);
      router.push("/allenamenti");
    } catch {
      setErroreUscita("Non eliminato: controlla la connessione e riprova.");
    }
  }

  if (vista === "prima") {
    return (
      <div data-tipo={tipo} className="contents">
        <PrimaDiIniziare
          scheda={scheda}
          righe={righe}
          ripresa={ripresa}
          ritmo={ritmo}
          onRitmo={(r) => {
            setRitmo(r);
            ricordaRitmo(r);
          }}
          preparazione={preparazione}
          onPreparazione={setCountdownSeconds}
          onInizia={inizia}
        />
      </div>
    );
  }

  if (vista === "fine" || !passo) {
    return (
      <div data-tipo={tipo} className="contents">
        <FineSessione
          sessioneId={sessione.id}
          tipo={tipo}
          righe={righe}
          fatte={fatte}
          inizioRef={inizio}
          nonSalvate={nonSalvate}
          sincronizza={sincronizza}
          onDone={() => router.push(tipo === "allenamento" ? "/allenamenti/storico" : "/allenamenti")}
        />
      </div>
    );
  }

  const inPausa = orologio?.pausa != null;
  const quota = orologio && orologio.tot > 0 ? 1 - restano / orologio.tot : 0;
  const bloccoPiede = (centro: React.ReactNode, destra: React.ReactNode) => (
    <div className={s.piede}>
      <button type="button" onClick={() => vaiA(Math.max(0, indice - 1))} disabled={indice === 0} aria-label="Torna indietro" className={`${s.secondario} disabled:opacity-40`}>
        ‹
      </button>
      {centro}
      {destra}
    </div>
  );
  const tempo = (
    <>
      <div className={s.tempo} role="timer">
        {mmss(restano)}
      </div>
      <div className={s.barra} aria-hidden>
        <u style={{ transform: `scaleX(${quota})` }} />
      </div>
    </>
  );
  const poi = <p className="text-center text-[15px] text-muted">{dopo ? `Poi: ${dopo.riga.esercizio_nome}${dopo.lato ? `, lato ${dopo.lato}` : ""}` : "Poi hai finito"}</p>;

  return (
    <div data-tipo={tipo} className="contents">
      <div className={s.sfondo} aria-hidden />
      <div className={s.live}>
        <div className={s.testa}>
          <button type="button" onClick={() => apriFoglio("esci")} className={`${s.secondario} min-h-11 rounded-full px-4 font-semibold`}>
            Esci
          </button>
          <div className="min-w-0">
            <b className="block truncate">{passo.blocco}</b>
            {passo.giri > 1 && (
              <span className="text-[15px] text-muted">
                Giro {passo.giro} di {passo.giri}
              </span>
            )}
          </div>
          <span className="text-[13px] leading-tight text-muted">{!wakeLock.isActive && "Lo schermo può spegnersi"}</span>
        </div>
        <div className={s.avanzamento} aria-hidden>
          {blocchiDi(righe).map((b) => {
            const suoi = passi.filter((p) => p.blocco === b.nome).length;
            const passati = passi.slice(0, indice).filter((p) => p.blocco === b.nome).length;
            return (
              <i key={b.nome} style={{ flex: suoi }}>
                <u style={{ transform: `scaleX(${suoi ? passati / suoi : 0})` }} />
              </i>
            );
          })}
        </div>
        {nonSalvate > 0 && (
          <button type="button" onClick={() => void sincronizza()} className="min-h-11 text-center text-[15px] text-spesa">
            Serie non ancora salvate: {nonSalvate}. Tocca per riprovare
          </button>
        )}

        {passo.tipo === "riposo" ? (
          <>
            <h1 className={s.nome}>{passo.cambio ? "Prendi fiato" : "Pausa"}</h1>
            {tempo}
            {record && (
              <p role="status" className="text-center font-semibold text-accent">
                Nuovo record: {record}
              </p>
            )}
            <div className={s.scena}>{dopo && <Figura nome={dopo.riga.esercizio_nome} />}</div>
            <div className="text-center">
              <p className="text-[15px] text-muted">Dopo</p>
              <h2 className="text-[24px] leading-tight">{dopo?.riga.esercizio_nome}</h2>
              <p className="text-muted">{dopo && obiettivo(dopo.riga)}</p>
            </div>
            <RiquadroConsiglio c={consiglioInPausa(passo, fatte, dopo, righe)} />
            {bloccoPiede(
              <button type="button" onClick={() => vaiA(indice + 1)} className={s.primario}>
                Salta la pausa
              </button>,
              <button
                type="button"
                onClick={() => setOrologio((o) => o && { ...o, fine: o.fine + AGGIUNTA_PAUSA_SEC * 1000, tot: o.tot + AGGIUNTA_PAUSA_SEC })}
                className={s.secondario}
              >
                +{AGGIUNTA_PAUSA_SEC} s
              </button>
            )}
          </>
        ) : (
          <>
            <div className={s.scena}>
              <Figura nome={passo.riga.esercizio_nome} />
            </div>
            <div>
              <h1 className={s.nome}>{passo.riga.esercizio_nome}</h1>
              {passo.lato && <span className={s.lato}>Lato {passo.lato}</span>}
            </div>
            {consigli.length > 0 && <RiquadroConsiglio c={consigli[nConsiglio % consigli.length]} onApri={() => apriFoglio("consigli")} />}
            {passo.tipo === "tempo" ? (
              <>
                <p className={s.lato}>{inPausa ? "In pausa" : orologio?.fase === "preparazione" ? "Preparati" : "Vai"}</p>
                {tempo}
                {poi}
                {bloccoPiede(
                  <button type="button" onClick={inPausa ? riparti : ferma} className={s.primario}>
                    {inPausa ? "Riprendi" : "Pausa"}
                  </button>,
                  <button type="button" onClick={() => vaiA(indice + 1)} className={s.secondario}>
                    Salta
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="text-center">
                  Obiettivo: <b>{obiettivo(passo.riga)}</b>
                  <UltimaVolta storico={storico[passo.riga.esercizio_id]} />
                </p>
                <div className={s.conta}>
                  <button type="button" onClick={() => setRip((v) => Math.max(0, v - 1))} aria-label="Una ripetizione in meno">
                    −
                  </button>
                  <b aria-live="polite">{rip}</b>
                  <button type="button" onClick={() => setRip((v) => Math.min(999, v + 1))} aria-label="Una ripetizione in più">
                    +
                  </button>
                </div>
                {passo.riga.tipo_metrica === "serie_rip_peso" && (
                  <label className={s.peso}>
                    <span className="text-muted">Peso</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={pesoDi(passo.riga)}
                      onChange={(e) => setPesi((p) => ({ ...p, [passo.riga.id]: e.target.value }))}
                      onFocus={(e) => e.currentTarget.select()}
                      className="field-input !w-20 text-center"
                    />
                    <span className="text-muted">kg</span>
                  </label>
                )}
                {poi}
                {bloccoPiede(
                  <button
                    type="button"
                    onClick={() => fatto(passo)}
                    disabled={passo.riga.tipo_metrica === "serie_rip_peso" && !decimaleSalvabile(pesoDi(passo.riga))}
                    className={`${s.primario} disabled:opacity-40`}
                  >
                    Fatto
                  </button>,
                  <button type="button" onClick={() => vaiA(indice + 1)} className={s.secondario}>
                    Salta
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>

      {foglio === "consigli" && passo.tipo !== "riposo" && (
        <ConsigliEsercizio nome={passo.riga.esercizio_nome} nota={passo.riga.note} azione="Continua" onChiudi={chiudiFoglio} />
      )}
      {foglio === "esci" && (
        <Sheet onClose={chiudiFoglio} area="allenamenti.sessione.conferma" className="flex flex-col gap-4 p-5">
          <TestataFoglio titolo="Vuoi fermarti?" onIndietro={chiudiFoglio} />
          <div className="flex flex-col gap-2">
            <button type="button" onClick={chiudiFoglio} className="btn-primary min-h-12">
              Continua
            </button>
            <button
              type="button"
              onClick={() => {
                setFoglio(null);
                setVista("fine");
              }}
              className="btn-secondary min-h-12"
            >
              Finisci qui e salva
            </button>
            <button type="button" onClick={() => router.push("/allenamenti")} className="btn-secondary min-h-12">
              Riprendo più tardi
            </button>
            <button type="button" onClick={() => void butta()} className="btn-danger min-h-12">
              Butta via questo allenamento
            </button>
            {erroreUscita && (
              <p role="alert" className="text-spesa">
                {erroreUscita}
              </p>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function RiquadroConsiglio({ c, onApri }: { c: Consiglio; onApri?: () => void }) {
  const dentro = (
    <>
      <b>{c.titolo}</b>
      {c.testo}
    </>
  );
  if (!onApri) return <div className={s.consiglio}>{dentro}</div>;
  return (
    <button type="button" onClick={onApri} className={s.consiglio}>
      {dentro}
    </button>
  );
}

const testoPeso = (kg: number | null | undefined) => (kg == null ? "" : scriviDecimale(kg));

function UltimaVolta({ storico }: { storico: StoricoEsercizio | undefined }) {
  const rip = (storico?.serie ?? []).map((x) => x.rip_effettive).filter((x): x is number => x != null).sort((a, b) => b - a);
  if (!storico || rip.length === 0) return null;
  const peso = Math.max(0, ...storico.serie.map((x) => x.peso_effettivo ?? 0));
  return (
    <span className="block text-[15px] text-muted">
      Ultima volta ({dataBreve(storico.data)}): {rip.join(", ")}
      {peso > 0 ? ` con ${scriviDecimale(peso)} kg` : ""}
    </span>
  );
}

// Le serie già registrate, numerate per giro nell'ordine in cui arrivano.
function serieDaLog(log: { scheda_esercizio_id: string; rip_effettive?: number | null }[], righe: SchedaEsercizioConNome[]): SerieFatta[] {
  const conta = new Map<string, number>();
  return log.map((l) => {
    const giro = (conta.get(l.scheda_esercizio_id) ?? 0) + 1;
    conta.set(l.scheda_esercizio_id, giro);
    const nome = righe.find((r) => r.id === l.scheda_esercizio_id)?.esercizio_nome ?? "Esercizio";
    return { rigaId: l.scheda_esercizio_id, nome, giro, rip: l.rip_effettive ?? null };
  });
}
