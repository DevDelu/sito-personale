"use client";

import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { tocca } from "@/lib/haptics";
import { useMemo, useState } from "react";
import { useModulo } from "@/hooks/useModulo";
import { useRouter } from "next/navigation";
import { aggiungiPasto, registraPastoDaTemplate, type AggiungiPastoState } from "../actions";
import { AlimentoSelector } from "@/components/alimentazione/AlimentoSelector";
import { alimentiFrequenti } from "@/lib/alimentazione/frequenti";
import type { Alimento, Pasto, TemplatePasto, TipoPasto } from "@/lib/alimentazione/types";

const oggi = () => oggiItaliaISO();

// 1 = lunedì .. 7 = domenica (getUTCDay() usa 0 = domenica, va rimappato) —
// stessa logica di giornoSettimanaDaData in lib/alimentazione/template.ts,
// duplicata qui perché quel file è server-only e questo è un componente client.
function giornoSettimanaDaData(dataIso: string): number {
  const giorno = new Date(`${dataIso}T00:00:00Z`).getUTCDay();
  return giorno === 0 ? 7 : giorno;
}

const TIPI: { value: TipoPasto; label: string }[] = [
  { value: "colazione", label: "Colazione" },
  { value: "pranzo", label: "Pranzo" },
  { value: "cena", label: "Cena" },
  { value: "spuntino", label: "Spuntino" },
];

export function AddMealForm({
  alimenti,
  pastiRecenti,
  pastiMese,
  oggi: oggiIso,
  templates,
  tipoIniziale,
}: {
  alimenti: Alimento[];
  pastiRecenti: Pasto[];
  pastiMese: Pasto[];
  oggi: string;
  templates: TemplatePasto[];
  tipoIniziale?: TipoPasto;
}) {
  const router = useRouter();
  const { state, pending, formProps } = useModulo<AggiungiPastoState>(aggiungiPasto, tocca);

  const [alimentiList, setAlimentiList] = useState(alimenti);
  const [tipoPasto, setTipoPasto] = useState<TipoPasto>(tipoIniziale ?? "colazione");
  const [alimentoId, setAlimentoId] = useState("");
  const [quantita, setQuantita] = useState("100");
  const [data, setData] = useState(oggi());

  function handleAlimentoCreato(nuovo: Alimento) {
    setAlimentiList((prev) =>
      prev.some((a) => a.id === nuovo.id) ? prev : [...prev, nuovo].sort((a, b) => a.nome.localeCompare(b.nome))
    );
  }

  const alimentoSelezionato = alimentiList.find((a) => a.id === alimentoId) ?? null;
  const quantitaNum = Number(quantita.replace(",", "."));
  const preview = useMemo(() => {
    if (!alimentoSelezionato || !Number.isFinite(quantitaNum) || quantitaNum <= 0) return null;
    const fattore = quantitaNum / 100;
    return {
      kcal: Math.round(alimentoSelezionato.kcal_100g * fattore * 10) / 10,
      proteine: Math.round(alimentoSelezionato.proteine_100g * fattore * 10) / 10,
      carboidrati: Math.round(alimentoSelezionato.carboidrati_100g * fattore * 10) / 10,
      grassi: Math.round(alimentoSelezionato.grassi_100g * fattore * 10) / 10,
    };
  }, [alimentoSelezionato, quantitaNum]);

  // "Duplica ultimo pasto simile": l'ultimo pasto registrato dello stesso
  // tipo, con l'alimento ancora presente in catalogo (alimento_id può essere
  // null se l'alimento originale è stato rimosso — snapshot storico, vedi
  // migration). Precompila alimento e quantità senza uscire dal flusso.
  const ultimoSimile = pastiRecenti.find(
    (p) => p.tipo_pasto === tipoPasto && p.alimento_id && alimentiList.some((a) => a.id === p.alimento_id)
  );

  // "Usati di recente": chip per il tipo pasto scelto, solo alimenti ancora
  // in catalogo. Un tap precompila alimento e quantità, "Aggiungi" salva.
  const frequenti = useMemo(
    () =>
      alimentiFrequenti(pastiMese, tipoPasto, oggiIso, 12)
        .filter((f) => f.alimentoId && alimentiList.some((a) => a.id === f.alimentoId))
        .slice(0, 6),
    [pastiMese, tipoPasto, oggiIso, alimentiList]
  );

  function duplicaUltimo() {
    if (!ultimoSimile || !ultimoSimile.alimento_id) return;
    setAlimentoId(ultimoSimile.alimento_id);
    setQuantita(String(ultimoSimile.quantita_g));
  }

  // Template del giorno/tipo pasto selezionati, se ne esiste uno con
  // composizione non vuota: mostra il pannello "Usa template" sopra al form
  // singolo, che resta comunque utilizzabile invariato (giorni/pasti senza
  // template, o per loggare qualcosa fuori piano).
  const giorno = giornoSettimanaDaData(data);
  const templateDelGiorno = templates.find(
    (t) => t.giorno_settimana === giorno && t.tipo_pasto === tipoPasto && t.composizione.length > 0
  );

  // Jolly per il tipo pasto corrente: alternative selezionabili manualmente
  // (es. panino da lavoro), non legate al giorno — vedi TemplateGrid.
  const jollyDisponibili = templates.filter(
    (t) => t.giorno_settimana === null && t.tipo_pasto === tipoPasto && t.composizione.length > 0
  );
  const [jollyId, setJollyId] = useState("");
  const jollyScelto = jollyDisponibili.find((t) => t.id === jollyId) ?? null;
  const template = jollyScelto ?? templateDelGiorno;

  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {TIPI.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={tipoPasto === t.value}
            onClick={() => {
              setTipoPasto(t.value);
              setJollyId("");
            }}
            className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 ease-out active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${
              tipoPasto === t.value
                ? "border-accent bg-accent text-accent-foreground shadow-sm"
                : "border-border text-muted hover:-translate-y-0.5 hover:text-foreground motion-reduce:hover:translate-y-0"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {jollyDisponibili.length > 0 && (
        <label className="flex flex-col gap-1.5 animate-slide-up">
          <span className="text-sm font-medium text-muted">Jolly disponibili per questo pasto</span>
          <select
            value={jollyId}
            onChange={(e) => setJollyId(e.target.value)}
            className="field-input bg-surface"
          >
            <option value="">Usa il template del giorno (se presente)</option>
            {jollyDisponibili.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
      )}

      {template && (
        <TemplatePanel
          key={template.id}
          template={template}
          data={data}
          tipoPasto={tipoPasto}
          alimenti={alimentiList}
        />
      )}

      <form {...formProps} className="flex flex-col gap-4 animate-slide-up">
      <input type="hidden" name="tipo_pasto" value={tipoPasto} />
      <input type="hidden" name="alimento_id" value={alimentoId} />

      {frequenti.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Usati di recente</span>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {frequenti.map((f) => (
              <button
                key={f.alimentoId}
                type="button"
                aria-pressed={alimentoId === f.alimentoId}
                onClick={() => {
                  setAlimentoId(f.alimentoId!);
                  setQuantita(String(f.ultimaQuantitaG));
                }}
                className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm transition-all duration-200 ease-out active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${
                  alimentoId === f.alimentoId ? "border-accent bg-accent/10 text-foreground" : "border-border text-muted"
                }`}
              >
                <span className="font-medium">{f.nome}</span>
                <span className="font-figures text-xs">{f.ultimaQuantitaG}g</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {ultimoSimile && (
        <button
          type="button"
          onClick={duplicaUltimo}
          className="btn-secondary min-h-[44px] self-stretch !px-3 !py-1.5 text-left text-[15px] !whitespace-normal md:self-start"
        >
          Duplica ultimo {TIPI.find((t) => t.value === tipoPasto)?.label.toLowerCase()} ({ultimoSimile.alimento_nome},{" "}
          {ultimoSimile.quantita_g}g)
        </button>
      )}

      <Field label="Alimento">
        <AlimentoSelector
          alimenti={alimentiList}
          value={alimentoId}
          onChange={setAlimentoId}
          onAlimentoCreato={handleAlimentoCreato}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Quantità (g)">
          <input
            name="quantita_g"
            type="number" inputMode="numeric"
            min="1"
            step="1"
            required
            value={quantita}
            onChange={(e) => setQuantita(e.target.value)}
            className="field-input bg-surface"
          />
        </Field>
        <Field label="Data">
          <input
            name="data"
            type="date"
            required
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="field-input bg-surface"
          />
        </Field>
      </div>

      {preview && (
        <div className="card flex flex-wrap gap-4 p-3 text-sm animate-fade-in">
          <PreviewValue label="Kcal" value={preview.kcal} />
          <PreviewValue label="Proteine" value={`${preview.proteine}g`} />
          <PreviewValue label="Carbo" value={`${preview.carboidrati}g`} />
          <PreviewValue label="Grassi" value={`${preview.grassi}g`} />
        </div>
      )}

      <Field label="Note (opzionale)">
        <textarea name="note" rows={2} className="field-input bg-surface" />
      </Field>

      {state?.error && (
        <p className="text-sm text-spesa" role="alert">
          {state.error}
        </p>
      )}

      {!alimentoId && (
        <p className="text-[13px] text-muted">Scegli un alimento dall&apos;elenco per poter aggiungere il pasto.</p>
      )}

      {/* Su telefono la barra resta in vista sopra la tab bar, con le kcal dell'anteprima */}
      <div
        className="sticky z-20 -mx-4 flex items-center gap-3 border-t border-border bg-surface/95 px-4 py-2.5 backdrop-blur-md max-md:bottom-[calc(var(--app-tabbar-height)+max(env(safe-area-inset-bottom),20px))] md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
      >
        <button type="submit" disabled={pending || !alimentoId} className="btn-primary min-h-[44px]">
          {pending ? "Salvataggio..." : "Aggiungi"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary min-h-[44px]">
          Annulla
        </button>
        {preview && (
          <span className="ml-auto text-[15px] font-medium tabular-nums md:hidden">{preview.kcal} kcal</span>
        )}
      </div>
      </form>
    </div>
  );
}

// Pannello "Usa template": elenca la composizione del template del
// giorno/tipo pasto correnti con le grammature target, editabili, e registra
// un Pasto reale per ogni voce in un'unica server action. Non tocca il form
// singolo sopra/sotto, che resta l'unico modo di loggare qualcosa fuori
// template.
function TemplatePanel({
  template,
  data,
  tipoPasto,
  alimenti,
}: {
  template: TemplatePasto;
  data: string;
  tipoPasto: TipoPasto;
  alimenti: Alimento[];
}) {
  const { state, pending, formProps } = useModulo(registraPastoDaTemplate, tocca);
  const [righe, setRighe] = useState(
    template.composizione.map((c) => ({ alimentoId: c.alimento_id, quantita: String(c.quantita_g) }))
  );

  function aggiornaQuantita(index: number, quantita: string) {
    setRighe((prev) => prev.map((r, i) => (i === index ? { ...r, quantita } : r)));
  }

  const composizionePayload = JSON.stringify(
    righe.map((r) => ({ alimento_id: r.alimentoId, quantita_g: Number(r.quantita.replace(",", ".")) }))
  );

  return (
    <form {...formProps} className="card flex animate-slide-up flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">Usa template: {template.nome}</span>
        <span className="text-xs text-muted">Registra tutte le voci qui sotto come un unico pasto.</span>
      </div>

      <input type="hidden" name="tipo_pasto" value={tipoPasto} />
      <input type="hidden" name="data" value={data} />
      <input type="hidden" name="composizione" value={composizionePayload} />

      <div className="flex flex-col gap-2">
        {righe.map((riga, index) => {
          const alimento = alimenti.find((a) => a.id === riga.alimentoId);
          return (
            <div key={riga.alimentoId} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 break-words">{alimento?.nome ?? "Alimento non trovato"}</span>
              <div className="flex shrink-0 items-center gap-1.5">
                <input
                  value={riga.quantita}
                  onChange={(e) => aggiornaQuantita(index, e.target.value)}
                  inputMode="decimal"
                  aria-label={`Quantità in grammi di ${alimento?.nome ?? "alimento"}`}
                  className="field-input min-h-[44px] w-20 bg-surface text-right"
                />
                <span className="text-[13px] text-muted">g</span>
              </div>
            </div>
          );
        })}
      </div>

      {state?.error && (
        <p className="text-sm text-spesa" role="alert">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-primary min-h-[44px] self-start">
        {pending ? "Registrazione..." : "Registra pasto da template"}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

function PreviewValue({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted">{label}</span>
      <span className="font-figures font-semibold">{value}</span>
    </div>
  );
}
