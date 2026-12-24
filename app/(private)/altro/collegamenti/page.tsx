import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Watch } from "lucide-react";
import { Garmin } from "@/components/collegamenti/Garmin";
import { ListGroup, ListRow } from "@/components/ui/ListGroup";
import { PageHeader } from "@/components/ui/PageHeader";
import { getIntegrazioneGoogle } from "@/lib/agenda/queries";
import { getStatoGarmin } from "@/lib/garmin/queries";
import s from "@/components/oggi/giornata.module.css";
import v from "@/components/oggi/vita.module.css";

export const metadata: Metadata = { title: "Chiavi e collegamenti" };

const dataOra = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Unico posto dove si inseriscono e si rinnovano chiavi e accessi (24/12/2026, scelta di
// Lorenzo). Un servizio nuovo (Strava) si aggiunge qui come card, mai nella sua sezione.
export default async function CollegamentiPage({ searchParams }: { searchParams: Promise<{ google_error?: string }> }) {
  const { google_error } = await searchParams;
  const [garminRes, googleRes] = await Promise.allSettled([getStatoGarmin(), getIntegrazioneGoogle()]);
  const garmin = garminRes.status === "fulfilled" ? garminRes.value : null;
  const google = googleRes.status === "fulfilled" ? googleRes.value : null;
  const statoGoogle = google?.stato ?? "non_connesso";
  // Solo se la chiave c'è, mai il valore.
  const presente = (chiave: string | undefined) => (chiave ? "Attiva" : "Manca");

  return (
    <div className="flex flex-col gap-6 md:mx-auto md:w-full md:max-w-3xl">
      <PageHeader title="Chiavi e collegamenti" parent={{ href: "/altro", label: "Altro" }} />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Chiavi e collegamenti</h1>

      <div className={s.home}>
        <section id="garmin" data-fb-area="altro.collegamenti.garmin" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-sky)" } as CSSProperties}>
          <Testa icona={<Watch size={22} aria-hidden="true" />} titolo="Garmin" sotto="Passi, sonno e battito in Salute" />
          {!garmin ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : garmin.mancaTabella ? (
            <p className={s.vuoto}>Manca la migration 048 su Supabase (supabase/048_salute_ricorrenti.sql).</p>
          ) : (
            <Garmin garmin={garmin.garmin} />
          )}
        </section>

        <section id="google" data-fb-area="altro.collegamenti.google" className={`${s.card} ${v.ancora}`} style={{ "--c": "var(--lp-red)" } as CSSProperties}>
          <Testa icona={<CalendarDays size={22} aria-hidden="true" />} titolo="Google" sotto="Calendario e posta in Agenda" />
          {googleRes.status === "rejected" ? (
            <p className={s.vuoto}>Non disponibile, riprova tra poco.</p>
          ) : (
            <div className="flex flex-col items-start gap-3">
              {google_error && (
                <p role="alert" className="text-[15px] text-spesa">
                  Collegamento con Google non riuscito ({google_error}). Riprova.
                </p>
              )}
              <p className={s.sotto}>
                {statoGoogle === "connesso"
                  ? `Collegato. ${google?.ultimo_sync ? `Ultimo aggiornamento ${dataOra(google.ultimo_sync)}.` : "Ancora nessun aggiornamento."}`
                  : statoGoogle === "scaduto"
                    ? "L'accesso è scaduto: ricollega l'account."
                    : "Non collegato. Non serve una chiave: entri con il tuo account Google."}
              </p>
              {/* Route API: con il prefetch Next la richiederebbe da solo. */}
              <Link prefetch={false} href="/api/agenda/auth/google" className={statoGoogle === "connesso" ? v.secondario : s.pulsante} style={{ marginTop: 0 }}>
                {statoGoogle === "non_connesso" ? "Collega Google" : "Ricollega Google"}
              </Link>
            </div>
          )}
        </section>
      </div>

      <div data-fb-area="altro.collegamenti.servizi" className="contents">
        <ListGroup title="Altri servizi">
          <ListRow title="Yahoo Finance" subtitle="Prezzi di azioni ed ETF" value="Senza chiave" />
          <ListRow title="CoinGecko" subtitle="Prezzi delle cripto" value={process.env.COINGECKO_DEMO_API_KEY ? "Attiva" : "Senza chiave"} />
          <ListRow title="Groq" subtitle="Assistente vocale" value={presente(process.env.GROQ_API_KEY)} />
          <ListRow title="Telegram" subtitle="Bot di Radar" value={presente(process.env.TELEGRAM_BOT_TOKEN)} />
        </ListGroup>
        <p className="-mt-4 px-1 text-[13px] text-muted md:text-sm">Le chiavi di Groq, Telegram e CoinGecko si cambiano su Vercel, non da qui.</p>
      </div>
    </div>
  );
}

function Testa({ icona, titolo, sotto }: { icona: ReactNode; titolo: string; sotto: string }) {
  return (
    <div className={s.cardTesta}>
      <span className={s.icona}>{icona}</span>
      <div>
        <h2 className={s.cardTitolo}>{titolo}</h2>
        <p className={s.cardSotto}>{sotto}</p>
      </div>
    </div>
  );
}
