"use client";

import { decimaleSalvabile, leggiDecimale, scriviDecimale } from "@/lib/numeri/decimale";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import Link from "next/link";
import { useStoricoMutations } from "@/hooks/useStoricoMutations";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import type { SessioneLogConNome } from "@/lib/allenamento/queries";
import type { Sessione } from "@/lib/allenamento/types";

function formatData(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

type RigaForm = {
  serie: string;
  rip: string;
  peso: string;
  tempo: string;
};

function statoRiga(l: SessioneLogConNome): RigaForm {
  return {
    serie: l.serie_effettive != null ? String(l.serie_effettive) : "",
    rip: l.rip_effettive != null ? String(l.rip_effettive) : "",
    peso: l.peso_effettivo != null ? scriviDecimale(l.peso_effettivo) : "",
    tempo: l.tempo_effettivo_sec != null ? String(l.tempo_effettivo_sec) : "",
  };
}

function numOrNull(v: string): number | null {
  return v.trim() ? Number(v) : null;
}

function raggruppaPerBlocco(log: SessioneLogConNome[]): { blocco: string; righe: SessioneLogConNome[] }[] {
  const mappa = new Map<string, SessioneLogConNome[]>();
  const ordine: string[] = [];
  for (const l of log) {
    if (!mappa.has(l.blocco)) {
      mappa.set(l.blocco, []);
      ordine.push(l.blocco);
    }
    mappa.get(l.blocco)!.push(l);
  }
  return ordine.map((blocco) => ({ blocco, righe: mappa.get(blocco)! }));
}

export function SessionDetailEditor({ sessione, log }: { sessione: Sessione; log: SessioneLogConNome[] }) {
  const router = useRouter();
  const { aggiornaSessione, eliminaSessione, aggiornaLog, eliminaLog, pending, error } = useStoricoMutations();

  const blocchi = useMemo(() => raggruppaPerBlocco(log), [log]);

  const [form, setForm] = useState<Record<string, RigaForm>>(() =>
    Object.fromEntries(log.map((l) => [l.id, statoRiga(l)]))
  );
  const [salvato, setSalvato] = useState<Record<string, SessioneLogConNome>>(() =>
    Object.fromEntries(log.map((l) => [l.id, l]))
  );

  const [durataMin, setDurataMin] = useState(sessione.durata_min != null ? String(sessione.durata_min) : "");
  const [sensazione, setSensazione] = useState<number | null>(sessione.sensazione);
  const [note, setNote] = useState(sessione.note ?? "");

  const [eliminandoLog, setEliminandoLog] = useState<SessioneLogConNome | null>(null);
  const [eliminandoSessione, setEliminandoSessione] = useState(false);

  function isDirty(id: string): boolean {
    const f = form[id];
    const s = statoRiga(salvato[id]);
    return f.serie !== s.serie || f.rip !== s.rip || f.peso !== s.peso || f.tempo !== s.tempo;
  }

  async function salvaRiga(id: string) {
    const f = form[id];
    await aggiornaLog(id, {
      serie_effettive: numOrNull(f.serie),
      rip_effettive: numOrNull(f.rip),
      peso_effettivo: leggiDecimale(f.peso),
      tempo_effettivo_sec: numOrNull(f.tempo),
    });
    setSalvato((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        serie_effettive: numOrNull(f.serie),
        rip_effettive: numOrNull(f.rip),
        peso_effettivo: leggiDecimale(f.peso),
        tempo_effettivo_sec: numOrNull(f.tempo),
      },
    }));
    router.refresh();
  }

  async function handleEliminaLog() {
    if (!eliminandoLog) return;
    try {
      await eliminaLog(eliminandoLog.id);
    } catch {
      return; // il dialogo resta aperto e mostra il motivo
    }
    setEliminandoLog(null);
    router.refresh();
  }

  async function salvaSessione() {
    await aggiornaSessione(sessione.id, {
      durata_min: durataMin.trim() ? Number(durataMin) : null,
      sensazione,
      note: note.trim() || null,
    });
    router.refresh();
  }

  async function handleEliminaSessione() {
    try {
      await eliminaSessione(sessione.id);
    } catch {
      return; // il dialogo resta aperto e mostra il motivo
    }
    router.push("/allenamenti/storico");
  }

  const testoData = formatData(sessione.data);
  const dataTitolo = testoData.charAt(0).toUpperCase() + testoData.slice(1);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={dataTitolo} parent={{ href: "/allenamenti/storico", label: "Storico" }} />
      <div className="hidden flex-col gap-1 md:flex">
        <Link prefetch={false} href="/allenamenti/storico" className="flex items-center gap-1 self-start text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          Storico
        </Link>
        <h1 className="font-display text-2xl font-semibold tracking-tight capitalize">{formatData(sessione.data)}</h1>
      </div>

      {error && !eliminandoLog && !eliminandoSessione && (
        <p className="text-sm text-spesa" role="alert">
          {error}
        </p>
      )}

      <div className="card flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-medium text-muted">Dati sessione</h2>
          <button
            type="button"
            onClick={() => setEliminandoSessione(true)}
            className="btn-secondary flex items-center gap-1.5 hover:!border-spesa/40 hover:!text-spesa"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Elimina sessione
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Durata (min)</span>
            <input
              type="number" inputMode="numeric"
              min="0"
              value={durataMin}
              onChange={(e) => setDurataMin(e.target.value)}
              className="field-input"
            />
          </label>
          <div className="col-span-2 flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Sensazione</span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setSensazione(sensazione === v ? null : v)}
                  aria-label={`Sensazione ${v} su 5`}
                  aria-pressed={sensazione === v}
                  className={`h-11 w-11 rounded-full md:h-8 md:w-8 border text-sm font-medium transition-all duration-200 ${
                    sensazione === v
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border text-muted hover:text-foreground"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Note</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="field-input" />
        </label>

        <div className="flex justify-end">
          <button type="button" onClick={salvaSessione} disabled={pending} className="btn-primary">
            {pending ? "Salvataggio..." : "Salva"}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {blocchi.map(({ blocco, righe }) => (
          <div key={blocco} className="card flex flex-col gap-3 p-4">
            <span className="font-display text-sm font-semibold">{blocco}</span>
            <div className="overflow-x-auto">
              <table className="w-full text-sm max-md:block">
                <thead className="max-md:hidden">
                  <tr className="border-b border-border text-left text-xs text-muted">
                    <th className="py-2 pr-3 font-medium">Esercizio</th>
                    <th className="py-2 pr-3 font-medium">Serie</th>
                    <th className="py-2 pr-3 font-medium">Rip.</th>
                    <th className="py-2 pr-3 font-medium">Peso (kg)</th>
                    <th className="py-2 pr-3 font-medium">Tempo (sec)</th>
                    <th aria-label="Azioni" className="py-2 pr-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="max-md:block">
                  {righe.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-border last:border-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-2 max-md:py-3"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap max-md:col-span-2 max-md:p-0 max-md:text-[15px] max-md:font-semibold max-md:whitespace-normal">{r.esercizio_nome}</td>
                      <td className="py-2 pr-3 max-md:p-0">
                        <span aria-hidden className="mb-1 block text-[13px] text-muted md:hidden">Serie</span>
                        <input
                          type="number" inputMode="numeric"
                          value={form[r.id].serie}
                          onChange={(e) => setForm((f) => ({ ...f, [r.id]: { ...f[r.id], serie: e.target.value } }))}
                          aria-label={`Serie, ${r.esercizio_nome}`}
                          className="field-input w-16 !py-1 max-md:w-full"
                        />
                      </td>
                      <td className="py-2 pr-3 max-md:p-0">
                        <span aria-hidden className="mb-1 block text-[13px] text-muted md:hidden">Ripetizioni</span>
                        <input
                          type="number" inputMode="numeric"
                          value={form[r.id].rip}
                          onChange={(e) => setForm((f) => ({ ...f, [r.id]: { ...f[r.id], rip: e.target.value } }))}
                          aria-label={`Ripetizioni, ${r.esercizio_nome}`}
                          className="field-input w-16 !py-1 max-md:w-full"
                        />
                      </td>
                      <td className="py-2 pr-3 max-md:p-0">
                        <span aria-hidden className="mb-1 block text-[13px] text-muted md:hidden">Peso (kg)</span>
                        <input
                          type="text" inputMode="decimal" autoComplete="off"
                          value={form[r.id].peso}
                          onChange={(e) => setForm((f) => ({ ...f, [r.id]: { ...f[r.id], peso: e.target.value } }))}
                          aria-label={`Peso (kg), ${r.esercizio_nome}`}
                          className="field-input w-20 !py-1 max-md:w-full"
                        />
                      </td>
                      <td className="py-2 pr-3 max-md:p-0">
                        <span aria-hidden className="mb-1 block text-[13px] text-muted md:hidden">Tempo (sec)</span>
                        <input
                          type="number" inputMode="numeric"
                          value={form[r.id].tempo}
                          onChange={(e) => setForm((f) => ({ ...f, [r.id]: { ...f[r.id], tempo: e.target.value } }))}
                          aria-label={`Tempo (sec), ${r.esercizio_nome}`}
                          className="field-input w-20 !py-1 max-md:w-full"
                        />
                      </td>
                      <td className="py-2 pr-3 max-md:col-span-2 max-md:p-0">
                        <div className="flex items-center gap-1 max-md:justify-end">
                          <button
                            type="button"
                            onClick={() => salvaRiga(r.id)}
                            disabled={pending || !isDirty(r.id) || !decimaleSalvabile(form[r.id].peso)}
                            aria-label="Salva riga"
                            className="btn-icon disabled:opacity-30"
                          >
                            <Save className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEliminandoLog(r)}
                            aria-label="Elimina riga"
                            className="btn-icon hover:!text-spesa"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {blocchi.length === 0 && (
          <div className="card flex items-center justify-center p-6">
            <p className="text-sm text-muted">Nessuna serie registrata per questa sessione.</p>
          </div>
        )}
      </div>

      {eliminandoLog && (
        <DeleteConfirmDialog
          titolo={eliminandoLog.esercizio_nome}
          title="Eliminare questa riga?"
          description={<>La serie registrata per &ldquo;{eliminandoLog.esercizio_nome}&rdquo; verrà rimossa definitivamente.</>}
          pending={pending}
          onConfirm={handleEliminaLog}
          error={error}
          onCancel={() => setEliminandoLog(null)}
        />
      )}

      {eliminandoSessione && (
        <DeleteConfirmDialog
          titolo={formatData(sessione.data)}
          title="Eliminare l'intera sessione?"
          description="Tutte le serie registrate in questa sessione verranno rimosse definitivamente. L'operazione non è reversibile."
          pending={pending}
          onConfirm={handleEliminaSessione}
          error={error}
          onCancel={() => setEliminandoSessione(false)}
        />
      )}
    </div>
  );
}
