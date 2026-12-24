import type { Metadata } from "next";
import { Upload, ListFilter, ReceiptText, ExternalLink, Layers, LogOut, Dumbbell, Apple, AudioLines, Bell, Cake, UserRound, WandSparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { ListGroup, ListRow, ListRowLink } from "@/components/ui/ListGroup";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Altro" };

// Rotta raggiunta solo dalla tab bar mobile (md:hidden altrove): contiene i
// moduli senza slot dedicato nella tab bar, più le stesse azioni che su
// desktop vivono nella topbar/sidebar (tema, area pubblica, esci).
export default function AltroPage() {
  return (
    <div className="flex flex-1 flex-col md:hidden">
      <PageHeader title="Altro" />

      <div data-fb-area="altro.menu" className="flex flex-1 flex-col justify-center gap-6 px-4 py-6">
        <ListGroup>
          <ListRowLink
            prefetch={false}
            href="/assistente"
            icon={<AudioLines className="h-5 w-5" strokeWidth={1.75} />}
            title="Assistente"
            subtitle="Parla con Radar"
            chevron
          />
        </ListGroup>

        <ListGroup title="Spese">
          <ListRowLink prefetch={false} href="/spese/importa" icon={<Upload className="h-5 w-5" strokeWidth={1.75} />} title="Importa" subtitle="Carica gli estratti" chevron />
          <ListRowLink prefetch={false} href="/spese/regole" icon={<ListFilter className="h-5 w-5" strokeWidth={1.75} />} title="Regole" subtitle="Categorie automatiche" chevron />
          <ListRowLink prefetch={false} href="/spese/attesi" icon={<ReceiptText className="h-5 w-5" strokeWidth={1.75} />} title="Attesi" subtitle="Bollette e abbonamenti" chevron />
        </ListGroup>

        <ListGroup>
          <ListRowLink
            prefetch={false}
            href="/agenda/compleanni"
            icon={<Cake className="h-5 w-5" strokeWidth={1.75} />}
            title="Compleanni"
            subtitle="Con avvisi per il regalo"
            chevron
          />
          <ListRowLink href="/carte" icon={<Layers className="h-5 w-5" strokeWidth={1.75} />} title="Carte" chevron />
          <ListRowLink
            prefetch={false}
            href="/allenamenti"
            icon={<Dumbbell className="h-5 w-5" strokeWidth={1.75} />}
            title="Allenamento"
            chevron
          />
          <ListRowLink
            prefetch={false}
            href="/alimentazione"
            icon={<Apple className="h-5 w-5" strokeWidth={1.75} />}
            title="Alimentazione"
            chevron
          />
          <ListRowLink
            prefetch={false}
            href="/prompt"
            icon={<WandSparkles className="h-5 w-5" strokeWidth={1.75} />}
            title="Prompt Builder"
            subtitle="Prompt per Gemini e Claude"
            chevron
          />
        </ListGroup>

        <ListGroup>
          <ListRowLink
            prefetch={false}
            href="/altro/profilo"
            icon={<UserRound className="h-5 w-5" strokeWidth={1.75} />}
            title="Profilo"
            subtitle="Altezza ed età"
            chevron
          />
          <ListRowLink
            prefetch={false}
            href="/impostazioni"
            icon={<Bell className="h-5 w-5" strokeWidth={1.75} />}
            title="Impostazioni"
            subtitle="Notifiche e avvisi"
            chevron
          />
          <ListRow title="Aspetto" subtitle="Scuro da solo la sera" trailing={<ThemeToggle app />} />
          <ListRow title="Nascondi importi" subtitle="Sfoca i totali se usi Radar in pubblico" trailing={<PrivacyToggle />} />
        </ListGroup>

        <ListGroup>
          <ListRowLink
            href="/"
            prefetch={false}
            icon={<ExternalLink className="h-5 w-5" strokeWidth={1.75} />}
            title="Area pubblica"
          />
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
  );
}
