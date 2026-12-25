"use client";

import { PATTERN_EURO_O_ZERO } from "@/lib/numeri/decimale";
import { BarraConferma } from "@/components/ui/Comandi";
import { useRouter } from "next/navigation";
import { useModulo } from "@/hooks/useModulo";
import { aggiungiCarta, type AggiungiCartaState } from "../actions";
import { riduciImmagine } from "@/lib/carte/riduci-immagine";

const PRODUCT_TYPES = [
  { value: "carta", label: "Carta" },
  { value: "energy_marker", label: "Energy Marker" },
  { value: "sigillato", label: "Sigillato" },
] as const;

const CONDITIONS = ["NM", "EX", "GD", "LP", "PL", "PO"] as const;

const LANGUAGES = [
  { value: "EN", label: "Inglese" },
  { value: "IT", label: "Italiano" },
  { value: "JP", label: "Giapponese" },
] as const;

async function aggiungiConImmagineRidotta(precedente: AggiungiCartaState, dati: FormData) {
  const immagine = dati.get("image");
  if (immagine instanceof File && immagine.size > 0) {
    const ridotta = await riduciImmagine(immagine);
    if ("error" in ridotta) return ridotta;
    dati.set("image", ridotta);
  }
  return aggiungiCarta(precedente, dati);
}

export function AddCardForm() {
  const router = useRouter();
  const { state, pending, formProps } = useModulo<AggiungiCartaState>(aggiungiConImmagineRidotta);

  return (
    <form {...formProps} className="flex w-full max-w-lg animate-slide-up flex-col gap-4">
      <Field label="Nome carta">
        <input name="name" type="text" required className="field-input bg-surface" />
      </Field>

      <Field label="Numero carta" hint="Es. FB10-070">
        <input
          name="card_number"
          type="text"
          required
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="field-input bg-surface"
        />
      </Field>

      <Field label="Immagine" hint="Opzionale — foto della carta.">
        <input name="image" type="file" accept="image/*" className="field-input max-md:min-h-11 bg-surface file:mr-3 file:rounded-md file:border-0 file:bg-[var(--accent)]/15 file:px-3 file:py-2 file:text-sm file:font-medium file:text-accent" />
      </Field>

      <Field label="Tipo prodotto">
        <select name="product_type" defaultValue="carta" className="field-input bg-surface">
          {PRODUCT_TYPES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Quantità">
          <input name="quantity" type="number" inputMode="numeric" min="1" step="1" required defaultValue={1} className="field-input bg-surface" />
        </Field>
        <Field label="Condizione">
          <select name="condition" defaultValue="NM" className="field-input bg-surface">
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Lingua">
          <select name="language" defaultValue="EN" className="field-input bg-surface">
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Prezzo di acquisto (€)">
          <input name="purchase_price" type="text" inputMode="decimal" autoComplete="off" pattern={PATTERN_EURO_O_ZERO} title="Solo numeri, con la virgola per i centesimi: 12,50" className="field-input bg-surface" />
        </Field>
      </div>

      <Field
        label="Prezzo attuale manuale (€)"
        hint="Se compilato, sovrascrive il prezzo automatico da Cardmarket e viene registrato come prezzo di oggi — utile per Energy Marker o carte senza storico prezzo."
      >
        <input name="manual_price" type="text" inputMode="decimal" autoComplete="off" pattern={PATTERN_EURO_O_ZERO} title="Solo numeri, con la virgola per i centesimi: 12,50" className="field-input bg-surface" />
      </Field>

      <Field label="Note (opzionale)">
        <textarea name="notes" rows={2} className="field-input bg-surface" />
      </Field>

      {state?.error && (
        <p className="text-sm text-spesa" role="alert">
          {state.error}
        </p>
      )}

      <BarraConferma>
        <button type="button" onClick={() => router.back()} className="btn-secondary max-md:hidden">
          Annulla
        </button>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Salvataggio..." : "Aggiungi"}
        </button>
      </BarraConferma>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted max-md:text-[15px]">
        {label}
        {hint && <span className="block text-[13px] font-normal text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
