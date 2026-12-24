"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { messaggioErrore } from "@/lib/messaggio-errore";
import type { Alimento } from "@/lib/alimentazione/types";
import { useAlimentoMutations } from "@/hooks/useAlimentoMutations";
import { BarcodeScanner } from "./BarcodeScanner";
import type { AlimentoTrovato } from "@/lib/alimentazione/ricerca-alimenti";
import { cercaProdottoDaBarcode } from "@/lib/alimentazione/openfoodfacts";

// Autocomplete + creazione inline di un alimento, stesso pattern UX di
// CategoriaSelector.tsx (Spese): un campo di ricerca che filtra il catalogo
// personale, con un'opzione "+ crea nuovo alimento" che apre un mini-form
// (nome + valori/100g) senza uscire dal flusso di logging pasto.
export function AlimentoSelector({
  alimenti,
  value,
  onChange,
  onAlimentoCreato,
}: {
  alimenti: Alimento[];
  value: string;
  onChange: (alimentoId: string) => void;
  onAlimentoCreato?: (alimento: Alimento) => void;
}) {
  const [query, setQuery] = useState("");
  const [mostraLista, setMostraLista] = useState(false);
  const [mostraForm, setMostraForm] = useState(false);
  const [nome, setNome] = useState("");
  const [kcal, setKcal] = useState("");
  const [proteine, setProteine] = useState("");
  const [carboidrati, setCarboidrati] = useState("");
  const [grassi, setGrassi] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [mostraScanner, setMostraScanner] = useState(false);
  const [cercaOff, setCercaOff] = useState(false);
  const [prodotti, setProdotti] = useState<AlimentoTrovato[] | null>(null);
  const [cercaProd, setCercaProd] = useState(false);
  const [erroreProd, setErroreProd] = useState<string | null>(null);
  const { creaAlimento, pending } = useAlimentoMutations();
  const listaId = useId();
  const contenitoreRef = useRef<HTMLDivElement>(null);

  // La lista si chiude con Esc o toccando fuori (su iPhone resta altrimenti aperta sopra la tastiera).
  useEffect(() => {
    if (!mostraLista) return;
    function fuori(e: PointerEvent) {
      if (contenitoreRef.current && !contenitoreRef.current.contains(e.target as Node)) setMostraLista(false);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setMostraLista(false);
    }
    document.addEventListener("pointerdown", fuori);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fuori);
      document.removeEventListener("keydown", esc);
    };
  }, [mostraLista]);

  const selezionato = alimenti.find((a) => a.id === value) ?? null;

  const risultati = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return alimenti.slice(0, 20);
    return alimenti.filter((a) => a.nome.toLowerCase().includes(q)).slice(0, 20);
  }, [alimenti, query]);

  function selezionaAlimento(a: Alimento) {
    onChange(a.id);
    setQuery(a.nome);
    setMostraLista(false);
  }

  // Solo a richiesta, mai a ogni lettera: Open Food Facts ammette poche ricerche al minuto.
  async function cercaInCommercio() {
    setCercaProd(true);
    setErroreProd(null);
    setProdotti(null);
    try {
      const res = await fetch(`/api/alimentazione/cerca?q=${encodeURIComponent(query.trim())}`);
      const json = (await res.json()) as { prodotti?: AlimentoTrovato[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Ricerca non riuscita.");
      setProdotti(json.prodotti ?? []);
    } catch (e) {
      setErroreProd(messaggioErrore(e));
    } finally {
      setCercaProd(false);
    }
  }

  async function prendiProdotto(p: AlimentoTrovato) {
    try {
      const nuovo = await creaAlimento({
        nome: p.nome,
        kcal100g: p.kcal_100g,
        proteine100g: p.proteine_100g,
        carboidrati100g: p.carboidrati_100g,
        grassi100g: p.grassi_100g,
      });
      onAlimentoCreato?.(nuovo);
      setProdotti(null);
      selezionaAlimento(nuovo);
    } catch (e) {
      setErroreProd(messaggioErrore(e));
    }
  }

  function apriCreazione() {
    setNome(query.trim());
    setMostraForm(true);
    setMostraLista(false);
    setFormError(null);
  }

  function apriScanner() {
    setMostraLista(false);
    setMostraScanner(true);
  }

  async function handleBarcodeRilevato(barcode: string) {
    setMostraScanner(false);
    setCercaOff(true);
    setFormError(null);
    try {
      const prodotto = await cercaProdottoDaBarcode(barcode);
      // Prodotto non trovato o richiesta fallita: fallback trasparente al
      // form manuale, nessun errore bloccante (OFF è un aiuto opzionale).
      setNome(prodotto?.nome ?? query.trim());
      setKcal(String(prodotto?.kcal100g ?? ""));
      setProteine(String(prodotto?.proteine100g ?? ""));
      setCarboidrati(String(prodotto?.carboidrati100g ?? ""));
      setGrassi(String(prodotto?.grassi100g ?? ""));
      if (prodotto && prodotto.kcal100g === null) {
        setFormError("Open Food Facts non riporta le kcal: copiale dall'etichetta.");
      }
      if (!prodotto) {
        setFormError("Prodotto non trovato su Open Food Facts: verifica/completa i valori a mano.");
      }
    } finally {
      setCercaOff(false);
      setMostraForm(true);
    }
  }

  async function handleCrea() {
    const nomeTrim = nome.trim();
    const kcalNum = Number(kcal.replace(",", "."));
    if (!nomeTrim) return setFormError("Inserisci un nome per l'alimento.");
    if (!kcal.trim() || !Number.isFinite(kcalNum) || kcalNum < 0) return setFormError("Le kcal per 100g non sono valide.");

    try {
      const nuovo = await creaAlimento({
        nome: nomeTrim,
        kcal100g: kcalNum,
        proteine100g: Number(proteine.replace(",", ".")) || 0,
        carboidrati100g: Number(carboidrati.replace(",", ".")) || 0,
        grassi100g: Number(grassi.replace(",", ".")) || 0,
      });
      onAlimentoCreato?.(nuovo);
      selezionaAlimento(nuovo);
      setMostraForm(false);
      setNome("");
      setKcal("");
      setProteine("");
      setCarboidrati("");
      setGrassi("");
    } catch (e) {
      setFormError(messaggioErrore(e));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative" ref={contenitoreRef}>
        <input
          type="text"
          enterKeyHint="search"
          value={mostraLista ? query : (selezionato?.nome ?? query)}
          onChange={(e) => {
            setQuery(e.target.value);
            setMostraLista(true);
            setProdotti(null);
            setErroreProd(null);
            if (value) onChange("");
          }}
          onFocus={() => setMostraLista(true)}
          // "Cerca" sulla tastiera non deve salvare il modulo che contiene il campo.
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder="Cerca un alimento..."
          aria-label="Alimento"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={mostraLista}
          aria-controls={mostraLista ? listaId : undefined}
          aria-haspopup="listbox"
          className="field-input w-full bg-surface"
        />
        {mostraLista && (
          <div className="relative z-10 mt-1 max-h-[32dvh] w-full md:absolute md:max-h-56 overflow-y-auto rounded-xl border border-border bg-surface shadow-lg animate-slide-down">
            <div id={listaId} role="listbox" aria-label="Alimenti trovati">
            {risultati.map((a) => (
              <button
                key={a.id}
                type="button"
                role="option"
                aria-selected={a.id === value}
                onClick={() => selezionaAlimento(a)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-surface-hover"
              >
                <span>{a.nome}</span>
                <span className="font-figures text-[13px] text-muted">{a.kcal_100g} kcal/100g</span>
              </button>
            ))}
            </div>
            {prodotti?.map((p) => (
              <button
                key={p.nome}
                type="button"
                disabled={pending}
                onClick={() => void prendiProdotto(p)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-border px-3 py-2 text-left text-sm hover:bg-surface-hover"
              >
                <span>{p.nome}</span>
                <span className="font-figures shrink-0 text-[13px] text-muted">{p.kcal_100g} kcal/100g</span>
              </button>
            ))}
            {(erroreProd || prodotti?.length === 0) && (
              <p role="status" className="border-t border-border px-3 py-2 text-sm text-muted">
                {erroreProd ?? "Nessun prodotto trovato: prova con marca e nome."}
              </p>
            )}
            {query.trim().length >= 3 && prodotti === null && (
              <button
                type="button"
                disabled={cercaProd}
                onClick={() => void cercaInCommercio()}
                className="flex w-full min-h-[44px] items-center gap-1.5 border-t border-border px-3 py-2 text-left text-sm font-medium text-accent hover:bg-surface-hover"
              >
                {cercaProd ? "Cerco tra i prodotti…" : `Cerca "${query.trim()}" tra i prodotti in commercio`}
              </button>
            )}
            <button
              type="button"
              onClick={apriCreazione}
              className="flex w-full min-h-[44px] items-center gap-1.5 border-t border-border px-3 py-2 text-left text-sm font-medium text-accent hover:bg-surface-hover"
            >
              + Crea nuovo alimento{query.trim() ? ` "${query.trim()}"` : ""}
            </button>
            <button
              type="button"
              onClick={apriScanner}
              className="flex w-full min-h-[44px] items-center gap-1.5 border-t border-border px-3 py-2 text-left text-sm font-medium text-accent hover:bg-surface-hover"
            >
              Cerca da barcode
            </button>
          </div>
        )}
      </div>

      {mostraScanner && <BarcodeScanner onDetected={handleBarcodeRilevato} onClose={() => setMostraScanner(false)} />}

      {mostraForm && (
        <div
          className="animate-slide-down flex flex-col gap-2 rounded-xl border border-dashed border-border p-3"
          // Invio in un campo del nuovo alimento salva l'alimento, non il modulo esterno.
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
            e.preventDefault();
            if (!pending) void handleCrea();
          }}
        >
          {cercaOff && <p className="text-xs text-muted">Ricerca prodotto su Open Food Facts...</p>}
          <input
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome alimento"
            aria-label="Nome alimento"
            className="field-input"
          />
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            <FieldMini label="Kcal/100g">
              <input
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                inputMode="decimal"
                className="field-input"
              />
            </FieldMini>
            <FieldMini label="Proteine/100g">
              <input
                value={proteine}
                onChange={(e) => setProteine(e.target.value)}
                inputMode="decimal"
                className="field-input"
              />
            </FieldMini>
            <FieldMini label="Carbo/100g">
              <input
                value={carboidrati}
                onChange={(e) => setCarboidrati(e.target.value)}
                inputMode="decimal"
                className="field-input"
              />
            </FieldMini>
          </div>
          <FieldMini label="Grassi/100g">
            <input
              value={grassi}
              onChange={(e) => setGrassi(e.target.value)}
              inputMode="decimal"
              className="field-input w-full md:w-32"
            />
          </FieldMini>
          {formError && (
            <p className="text-sm text-spesa" role="alert">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMostraForm(false);
                setFormError(null);
              }}
              className="btn-secondary"
            >
              Annulla
            </button>
            <button type="button" onClick={handleCrea} disabled={pending} className="btn-primary">
              {pending ? "Salvataggio..." : "Salva alimento"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FieldMini({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}
