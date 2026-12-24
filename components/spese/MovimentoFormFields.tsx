"use client";

import { PATTERN_EURO } from "@/lib/numeri/decimale";
import type { ReactNode } from "react";
import type { Categoria, TipoCategoria } from "@/lib/types";
import type { useMovimentoForm } from "@/hooks/useMovimentoForm";
import { CategoriaPickerSheet } from "./CategoriaPickerSheet";

export function MovimentoFormFields({
  form,
  categorie,
  tipo,
  onCategoriaCreata,
}: {
  form: ReturnType<typeof useMovimentoForm>;
  categorie: Categoria[];
  tipo: TipoCategoria;
  onCategoriaCreata?: (categoria: Categoria) => void;
}) {
  return (
    <>
      <Field label="Titolo">
        <input
          value={form.titolo}
          autoCapitalize="sentences"
          onChange={(e) => form.setTitolo(e.target.value)}
          required
          className="field-input"
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Importo (€)">
          <input
            type="text" inputMode="decimal" autoComplete="off" pattern={PATTERN_EURO} title="Solo numeri, con la virgola per i centesimi: 12,50"
            value={form.importo}
            onChange={(e) => form.setImporto(e.target.value)}
            required
            className="field-input"
          />
        </Field>
        <Field label="Data">
          <input
            type="date"
            value={form.data}
            onChange={(e) => form.setData(e.target.value)}
            required
            className="field-input"
          />
        </Field>
      </div>

      <Field label="Categoria" gruppo>
        <CategoriaPickerSheet
          obbligatoria
          categorie={categorie}
          tipo={tipo}
          value={form.categoriaId}
          onChange={form.setCategoriaId}
          onCategoriaCreata={onCategoriaCreata}
        />
      </Field>

      {form.mostraNominativo && (
        <div className="animate-slide-down">
          <Field label="Nominativo">
            <input
              value={form.nominativo}
              onChange={(e) => form.setNominativo(e.target.value)}
              className="field-input"
            />
          </Field>
        </div>
      )}

      {form.mostraDettaglio && (
        <div className="animate-slide-down">
          <Field label="Beneficiario / dettaglio">
            <input
              value={form.dettaglio}
              onChange={(e) => form.setDettaglio(e.target.value)}
              className="field-input"
            />
          </Field>
        </div>
      )}

      <Field label="Descrizione (opzionale)">
        <textarea
          value={form.descrizione}
          onChange={(e) => form.setDescrizione(e.target.value)}
          rows={2}
          className="field-input"
        />
      </Field>
    </>
  );
}

// gruppo: per un campo fatto di pulsanti; una <label> girerebbe i tocchi al primo.
function Field({ label, children, gruppo = false }: { label: string; children: ReactNode; gruppo?: boolean }) {
  const Contenitore = gruppo ? "div" : "label";
  return (
    <Contenitore className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
    </Contenitore>
  );
}
