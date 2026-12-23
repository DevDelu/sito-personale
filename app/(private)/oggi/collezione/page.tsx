import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import { BarraGiornata } from "@/components/oggi/BarraGiornata";
import { getCollectionOverview } from "@/lib/carte/queries";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Collezione" };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const COLORI = ["#ec5a6a", "#7e2537", "#f2b33d", "#1fa67a", "#7a5cf0", "#2fb4e8", "#f08a3c"];

export default async function CollezionePage() {
  const ov = await getCollectionOverview().catch(() => null);
  const vetrina = ov ? [...ov.hero, ...ov.resto].slice(0, 7) : [];
  const valoreVetrina = vetrina.reduce((t, c) => t + (c.current_price ?? 0) * c.quantity, 0);
  const pezzi = ov ? [...ov.hero, ...ov.resto].reduce((t, c) => t + c.quantity, 0) : 0;

  return (
    <div className="flex flex-col gap-4 md:mx-auto md:w-full md:max-w-3xl">
      <BarraGiornata />
      <div className={s.home}>
        <header data-fb-area="oggi.collezione.titolo">
          <h1 className={v.titolo}>La tua collezione</h1>
          <p className={v.sottotitolo}>Tocca una carta per tirarla fuori, apri Carte per il dettaglio e i prezzi.</p>
        </header>

        {ov === null ? (
          <p className={s.card}>Collezione non disponibile, riprova tra poco.</p>
        ) : (
          <>
            <section data-fb-area="oggi.collezione.vetrina" className={s.card}>
              <div className={v.riga}>
                <h2 className={s.cardTitolo}>In vetrina</h2>
                {vetrina.length > 0 && (
                  <span className={s.sotto}>
                    Le {vetrina.length} più care: <span className="importo">{euro.format(valoreVetrina)}</span>
                  </span>
                )}
              </div>
              {vetrina.length === 0 ? (
                <p className={s.vuoto} style={{ marginTop: 12 }}>
                  Nessuna carta ancora. Aggiungile da Carte.
                </p>
              ) : (
                <div className={v.vetrina}>
                  {vetrina.map((c, i) => {
                    const mezzo = (vetrina.length - 1) / 2;
                    return (
                      <Link
                        prefetch={false}
                        key={c.id}
                        href="/carte"
                        className={v.carta}
                        data-fb-entita={`carta:${c.id}`}
                        title={c.name}
                        style={{ "--c": COLORI[i % COLORI.length], "--r": `${(i - mezzo) * 7}deg`, "--y": `${Math.abs(i - mezzo) * 6}px` } as CSSProperties}
                      >
                        {c.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.image_url} alt={c.name} loading="lazy" />
                        ) : (
                          <span className="block p-2 text-[12px] font-bold text-white">{c.name}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <section data-fb-area="oggi.collezione.numeri" className={s.statistiche} style={{ marginTop: 0 }}>
              <div className={s.statistica} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
                <span>Valore totale</span>
                <b>
                  <span className="importo">{euro.format(ov.valoreTotale)}</span>
                </b>
              </div>
              <div className={s.statistica} style={{ "--c": "var(--lp-blue)" } as CSSProperties}>
                <span>Carte diverse</span>
                <b>{ov.numeroCarte}</b>
              </div>
              <div className={s.statistica} style={{ "--c": "var(--lp-green)" } as CSSProperties}>
                <span>Pezzi in tutto</span>
                <b>{pezzi}</b>
              </div>
              <Link prefetch={false} href="/carte" className={s.statistica} style={{ "--c": "var(--lp-orange)" } as CSSProperties}>
                <span>Dettaglio e prezzi</span>
                <b>
                  <Layers size={20} className="mr-2 inline align-[-2px]" aria-hidden="true" />
                  Carte
                </b>
              </Link>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
