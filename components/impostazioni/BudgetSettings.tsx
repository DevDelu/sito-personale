"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { salvaBudget } from "@/app/(private)/impostazioni/actions";

// Budget mensile delle uscite: la home Oggi lo usa per dire quanto resta al giorno.
export function BudgetSettings({ importo, mancaTabella }: { importo: number | null; mancaTabella: boolean }) {
  const router = useRouter();
  const [testo, setTesto] = useState(importo ? String(importo).replace(".", ",") : "");
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);

  if (mancaTabella) {
    return <p className="text-[15px]">Manca la migration 041 su Supabase (supabase/041_budget_spese.sql): eseguila e ricarica.</p>;
  }

  async function salva(valore: number | null) {
    setInCorso(true);
    const r = await salvaBudget(valore);
    setInCorso(false);
    setMsg(r.error ?? (valore === null ? "Budget tolto." : "Salvato."));
    if (!r.error) router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(testo.replace(/\./g, "").replace(",", "."));
        salva(testo.trim() ? n : null);
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-[15px] font-medium">Uscite al mese (€)</span>
        <input
          className="field-input importo"
          inputMode="decimal"
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          placeholder="Es. 1200"
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary min-h-11 flex-1" disabled={inCorso}>
          Salva
        </button>
        {importo !== null && (
          <button type="button" className="btn-secondary min-h-11" disabled={inCorso} onClick={() => { setTesto(""); salva(null); }}>
            Togli
          </button>
        )}
      </div>
      {msg && (
        <p role="status" className="text-[13px] text-muted">
          {msg}
        </p>
      )}
    </form>
  );
}
