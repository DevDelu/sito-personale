import type { Metadata } from "next";
import { Apple, Banknote, Bell, Cake, Dumbbell, ExternalLink, History, KeyRound, ListFilter, LogOut, ReceiptText, Upload, UserRound, WandSparkles, type LucideIcon } from "lucide-react";
import { ListGroup, ListRowLink } from "@/components/ui/ListGroup";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Altro" };

type Voce = { href: string; icona: LucideIcon; titolo: string; sotto: string };

// Tutto ciò che non serve ogni giorno, diviso per sezione (24/12/2026, scelta di
// Lorenzo): le sezioni in alto restano senza pulsanti secondari. Qui niente doppioni
// di ciò che sta già nelle pillole, nella testata o nel pulsante Parla.
const GRUPPI: { titolo: string; voci: Voce[] }[] = [
  {
    titolo: "Spese",
    voci: [
      { href: "/spese/importa", icona: Upload, titolo: "Importa", sotto: "Carica gli estratti" },
      { href: "/spese/regole", icona: ListFilter, titolo: "Regole", sotto: "Categorie automatiche" },
      { href: "/spese/attesi", icona: ReceiptText, titolo: "Attesi", sotto: "Bollette e abbonamenti" },
      { href: "/altro/buste-paga", icona: Banknote, titolo: "Buste paga", sotto: "Netto, RAL, ferie e note" },
    ],
  },
  {
    titolo: "Investimenti",
    voci: [{ href: "/investimenti/importa", icona: Upload, titolo: "Importa", sotto: "Carica le operazioni" }],
  },
  {
    titolo: "Allenamento",
    voci: [
      { href: "/allenamenti/schede", icona: Dumbbell, titolo: "Le mie schede", sotto: "Crea e modifica" },
      { href: "/allenamenti/storico", icona: History, titolo: "Storico", sotto: "Sessioni e progressi" },
    ],
  },
  {
    titolo: "Alimentazione",
    voci: [{ href: "/alimentazione/gestione", icona: Apple, titolo: "Tutti i pasti", sotto: "Cerca, modifica o elimina" }],
  },
  {
    titolo: "Agenda",
    voci: [{ href: "/agenda/compleanni", icona: Cake, titolo: "Compleanni", sotto: "Con avvisi per il regalo" }],
  },
  {
    titolo: "Strumenti",
    voci: [{ href: "/prompt", icona: WandSparkles, titolo: "Prompt Builder", sotto: "Prompt per Gemini e Claude" }],
  },
  {
    titolo: "Radar",
    voci: [
      { href: "/altro/profilo", icona: UserRound, titolo: "Profilo", sotto: "Altezza, età, attività e obiettivo" },
      { href: "/impostazioni", icona: Bell, titolo: "Impostazioni", sotto: "Notifiche e avvisi" },
      { href: "/altro/collegamenti", icona: KeyRound, titolo: "Chiavi e collegamenti", sotto: "Garmin, Google e altri servizi" },
    ],
  },
];

export default function AltroPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 md:mx-auto md:w-full md:max-w-3xl">
      <PageHeader title="Altro" />
      <h1 className="hidden font-display text-2xl font-semibold tracking-tight md:block">Altro</h1>

      <div data-fb-area="altro.menu" className="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start">
        {GRUPPI.map((g) => (
          <ListGroup key={g.titolo} title={g.titolo}>
            {g.voci.map((x) => (
              <ListRowLink key={x.href} prefetch={false} href={x.href} icon={<x.icona className="h-5 w-5" strokeWidth={1.75} />} title={x.titolo} subtitle={x.sotto} chevron />
            ))}
          </ListGroup>
        ))}

        {/* Su desktop stanno in fondo alla barra laterale. */}
        <div className="md:hidden">
          <ListGroup>
            <ListRowLink href="/" prefetch={false} icon={<ExternalLink className="h-5 w-5" strokeWidth={1.75} />} title="Area pubblica" />
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="flex min-h-[56px] w-full items-center gap-3 pr-4 text-left active:bg-surface-hover">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                  <LogOut className="h-5 w-5 text-spesa" strokeWidth={1.75} />
                </span>
                <span className="flex-1 text-[17px] text-spesa">Esci</span>
              </button>
            </form>
          </ListGroup>
        </div>
      </div>
    </div>
  );
}
