"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight, Plus } from "lucide-react";
import { messaggioErrore } from "@/lib/messaggio-errore";
import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { Sheet } from "@/components/ui/Sheet";
import { useColoriCategorie } from "@/hooks/useColoriCategorie";
import { useCategoriaMutations } from "@/hooks/useCategoriaMutations";
import type { Categoria, TipoCategoria } from "@/lib/types";

// Scelta della categoria, uguale ovunque (nuovo movimento, modifica, modifica in blocco):
// si tocca una categoria, poi si conferma. Indietro lascia tutto com'era.
// Mai dentro una <label>: il tocco su una categoria veniva girato al pulsante che apre
// l'elenco, e il foglio si riapriva da solo appena scelto.
export function CategoriaPickerSheet({
  categorie,
  tipo,
  value,
  onChange,
  onCategoriaCreata,
  name,
  obbligatoria = false,
  sfondo = "background",
}: {
  categorie: Categoria[];
  tipo: TipoCategoria;
  value: string;
  onChange: (categoriaId: string) => void;
  onCategoriaCreata?: (categoria: Categoria) => void;
  name?: string;
  // false: si può non sceglierne nessuna, e il movimento va su "Altro".
  obbligatoria?: boolean;
  sfondo?: "background" | "surface";
}) {
  const [aperto, setAperto] = useState(false);
  const [scelta, setScelta] = useState(value);
  const [mostraNuova, setMostraNuova] = useState(false);
  const [nuovaNome, setNuovaNome] = useState("");
  const [nuovaErrore, setNuovaErrore] = useState<string | null>(null);
  const { creaCategoria, pending: creandoCategoria } = useCategoriaMutations();
  const coloreDi = useColoriCategorie(categorie);

  const categorieFiltrate = categorie.filter((c) => c.tipo === tipo);
  const selezionata = categorieFiltrate.find((c) => c.id === value);

  function apri() {
    setScelta(selezionata ? value : "");
    setMostraNuova(false);
    setNuovaNome("");
    setNuovaErrore(null);
    setAperto(true);
  }

  function indietro() {
    if (!mostraNuova) return setAperto(false);
    setMostraNuova(false);
    setNuovaErrore(null);
  }

  async function handleCrea() {
    const nome = nuovaNome.trim();
    if (!nome) {
      setNuovaErrore("Inserisci un nome per la nuova categoria.");
      return;
    }
    try {
      const nuova = await creaCategoria(nome, tipo);
      onCategoriaCreata?.(nuova);
      onChange(nuova.id);
      setAperto(false);
    } catch (e) {
      setNuovaErrore(messaggioErrore(e));
    }
  }

  const voce = (id: string, nome: string, colore: string | null) => {
    const attiva = scelta === id;
    return (
      <button
        key={id || "nessuna"}
        type="button"
        role="radio"
        aria-checked={attiva}
        onClick={() => setScelta(id)}
        style={{
          backgroundColor: colore ? `color-mix(in srgb, ${colore} ${attiva ? 30 : 13}%, transparent)` : "var(--app-velo)",
          borderColor: attiva ? (colore ?? "var(--accent)") : "transparent",
        }}
        className="flex min-h-12 items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left text-[16px] font-medium"
      >
        <span className="min-w-0 break-words">{nome}</span>
        {attiva && <Check className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
      </button>
    );
  };

  return (
    <>
      {/* type="hidden" è escluso dalla validazione nativa del browser: vuoto è ammesso,
          aggiungiMovimento() usa "Altro". */}
      {name && <input type="hidden" name={name} value={value} />}

      <button
        type="button"
        onClick={apri}
        aria-haspopup="dialog"
        aria-label={`Categoria: ${selezionata?.nome ?? "nessuna"}`}
        className={`field-input flex min-h-11 w-full items-center justify-between gap-2 text-left ${sfondo === "surface" ? "bg-surface" : ""}`}
      >
        {selezionata ? (
          <span
            className="min-w-0 truncate rounded-lg px-2 py-0.5"
            style={{ backgroundColor: `color-mix(in srgb, ${coloreDi(selezionata.nome, selezionata.colore)} 22%, transparent)` }}
          >
            {selezionata.nome}
          </span>
        ) : (
          <span className="text-muted">{obbligatoria ? "Scegli una categoria" : "Nessuna (Altro)"}</span>
        )}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {/* Fuori dal foglio che lo ospita: lì dentro un elemento fisso resterebbe chiuso nei suoi bordi. */}
      {aperto &&
        createPortal(
          <Sheet onClose={() => setAperto(false)} className="max-w-md p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="spese.scegli-categoria">
            <div className="flex flex-col gap-4">
              <TestataFoglio titolo={mostraNuova ? "Nuova categoria" : "Categoria"} onIndietro={indietro} />

              {mostraNuova ? (
                <>
                  <input
                    autoFocus
                    aria-label="Nome della nuova categoria"
                    value={nuovaNome}
                    onChange={(e) => setNuovaNome(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleCrea();
                      }
                    }}
                    placeholder="Nome"
                    className="field-input"
                  />
                  {nuovaErrore && (
                    <p className="text-sm text-spesa" role="alert">
                      {nuovaErrore}
                    </p>
                  )}
                  <PiedeFoglio>
                    <button type="button" onClick={handleCrea} disabled={creandoCategoria} className="btn-primary">
                      {creandoCategoria ? "Creo..." : "Crea e usa"}
                    </button>
                  </PiedeFoglio>
                </>
              ) : (
                <>
                  <div role="radiogroup" aria-label="Categoria" className="grid grid-cols-2 gap-2">
                    {!obbligatoria && voce("", "Nessuna", null)}
                    {categorieFiltrate.map((c) => voce(c.id, c.nome, coloreDi(c.nome, c.colore)))}
                  </div>
                  <PiedeFoglio>
                    <button type="button" onClick={() => setMostraNuova(true)} className="btn-secondary mr-auto">
                      <Plus className="h-4 w-4" aria-hidden="true" /> Nuova
                    </button>
                    <button
                      type="button"
                      disabled={obbligatoria && !scelta}
                      onClick={() => {
                        onChange(scelta);
                        setAperto(false);
                      }}
                      className="btn-primary"
                    >
                      Conferma
                    </button>
                  </PiedeFoglio>
                </>
              )}
            </div>
          </Sheet>,
          document.querySelector(".app-shell") ?? document.body
        )}
    </>
  );
}
