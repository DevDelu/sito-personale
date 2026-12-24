"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { confermaBuste } from "@/app/(private)/altro/buste-paga/actions";
import { BarraConferma } from "@/components/ui/Comandi";
import { ordina } from "@/lib/buste-paga/controlli";
import { leggiPdf } from "@/lib/buste-paga/leggi-pdf";
import type { Busta } from "@/lib/buste-paga/tipi";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import { mostraToast } from "@/lib/toast/bus";
import { chiave, euro, titoloBusta } from "./testi";

type Lettura = { file: string; busta: Busta | null; errore: string | null };

// Legge i PDF nel browser e chiede conferma. Finché c'è un elenco da confermare la
// pagina mostra solo quello (`onLettura`).
export function CaricaBuste({ buste, onLettura }: { buste: Busta[]; onLettura: (aperta: boolean) => void }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [letture, setLetture] = useState<Lettura[]>([]);
  const [fase, setFase] = useState<"ferma" | "leggo" | "salvo">("ferma");
  const [errore, setErrore] = useState<string | null>(null);
  const lette = letture.flatMap((l) => (l.busta ? [l.busta] : []));

  function mostra(l: Lettura[]) {
    setLetture(l);
    onLettura(l.length > 0);
  }

  async function leggi(file: File[]) {
    if (!file.length) return;
    setErrore(null);
    setFase("leggo");
    // Due file dello stesso mese: vale quello emesso dopo.
    const perMese = new Map<string, Lettura>();
    const falliti: Lettura[] = [];
    for (const f of file) {
      try {
        const busta = await leggiPdf(f);
        const gia = perMese.get(chiave(busta))?.busta;
        if (!gia || (busta.emessaIl ?? "") >= (gia.emessaIl ?? "")) perMese.set(chiave(busta), { file: f.name, busta, errore: null });
      } catch (e) {
        falliti.push({ file: f.name, busta: null, errore: e instanceof Error && e.message.length < 90 ? e.message : "PDF non leggibile." });
      }
    }
    const buone = ordina([...perMese.values()].flatMap((l) => (l.busta ? [l.busta] : []))).map((b) => perMese.get(chiave(b))!);
    mostra([...falliti, ...buone]);
    setFase("ferma");
  }

  async function conferma() {
    setFase("salvo");
    setErrore(null);
    try {
      const esito = await confermaBuste(lette);
      if (esito.error) return setErrore(esito.error);
      mostraToast({ testo: lette.length === 1 ? "Busta salvata" : `${lette.length} buste salvate` });
      mostra([]);
      router.refresh();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setFase("ferma");
    }
  }

  if (letture.length > 0) {
    return (
      <div className="flex flex-col gap-4 pb-20 md:pb-0" data-fb-area="altro.buste-paga.carica">
        <p className="text-[15px] text-muted">
          {lette.length === 0 ? "Nessuna busta letta." : `Ho letto ${lette.length === 1 ? "una busta" : `${lette.length} buste`}. Controlla e conferma.`}
        </p>
        <ul className="card flex flex-col divide-y divide-[var(--app-hairline)] px-4">
          {letture.map((l) => (
            <li key={l.busta ? chiave(l.busta) : l.file} className="flex min-h-[52px] items-center gap-3 py-2">
              {l.busta ? (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px]">{titoloBusta(l.busta)}</span>
                    {buste.some((b) => chiave(b) === chiave(l.busta!)) && <span className="block text-[13px] text-muted">Sostituisce quella già salvata</span>}
                  </span>
                  <span className="importo font-figures text-[15px]">{euro(l.busta.netto)}</span>
                </>
              ) : (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{l.file}</span>
                  <span className="block text-[13px] text-spesa">{l.errore}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        {errore && (
          <p className="text-sm text-spesa" role="alert">
            {errore}
          </p>
        )}
        <BarraConferma>
          <button type="button" className="btn-secondary" disabled={fase === "salvo"} onClick={() => mostra([])}>
            Annulla
          </button>
          {lette.length > 0 && (
            <button type="button" className="btn-primary" disabled={fase === "salvo"} onClick={() => void conferma()}>
              {fase === "salvo" ? "Salvataggio..." : "Conferma"}
            </button>
          )}
        </BarraConferma>
      </div>
    );
  }

  return (
    <section data-fb-area="altro.buste-paga.carica" className="card flex flex-col gap-3 p-4">
      <h2 className="text-[19px]">{buste.length ? "Carica altre buste" : "Carica le tue buste paga"}</h2>
      <p className="text-[15px] text-muted">
        Anche tutte insieme, in PDF. Il file resta sul tuo dispositivo: Radar salva solo importi e presenze, mai IBAN o codice fiscale.
      </p>
      <input
        ref={campo}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        aria-label="Scegli le buste paga in PDF"
        onChange={(e) => {
          const file = [...(e.target.files ?? [])];
          e.target.value = "";
          void leggi(file);
        }}
      />
      <button type="button" className="btn-secondary min-h-11 justify-center" disabled={fase === "leggo"} onClick={() => campo.current?.click()}>
        <FileUp className="h-5 w-5" aria-hidden="true" />
        {fase === "leggo" ? "Leggo i PDF..." : "Scegli i PDF"}
      </button>
    </section>
  );
}
