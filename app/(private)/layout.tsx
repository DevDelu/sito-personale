import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/supabase/dal";
import { isOwner, isTester } from "@/lib/supabase/owner";
import { ThemeToggle } from "@/components/theme-toggle";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { Sidebar } from "@/components/sidebar";
import { ParlaFlottante } from "@/components/shell/ParlaFlottante";
import { AvvioSullaHome } from "@/components/shell/AvvioSullaHome";
import { RefreshAlRitorno } from "@/components/shell/RefreshAlRitorno";
import { PullToRefresh } from "@/components/shell/PullToRefresh";
import { ToastHost } from "@/components/ui/ToastHost";
import { FeedbackProvider } from "@/components/feedback/FeedbackProvider";
import { AssistenteHost } from "@/components/assistente/AssistenteHost";
import { AvvioRadar } from "@/components/shell/AvvioRadar";
import { appViewport } from "@/lib/app-viewport";

export const viewport = appViewport;

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  const areaPubblicaLink = (
    <Link prefetch={false} href="/" aria-label="Area pubblica" className="btn-secondary flex items-center gap-1.5 !px-3 !py-1.5">
      <ExternalLink className="h-3.5 w-3.5" />
      <span>Area pubblica</span>
    </Link>
  );

  const logoutForm = (
    <form action="/api/auth/logout" method="post">
      <button type="submit" className="btn-secondary !px-3 !py-1.5">
        Esci
      </button>
    </form>
  );

  return (
    // .app-shell delimita lo scope di tutto lo stile mobile nuovo (vedi
    // "UI mobile" in CLAUDE.md): sotto 768px la tab bar in basso sostituisce
    // la topbar con hamburger/drawer di prima, quindi il contenuto ha
    // padding sia sopra (safe-area) che sotto (tab bar + safe-area).
    // Da md in su la sidebar desktop resta identica a prima.
    // min-h-[100dvh] (non min-h-full): min-height:100% richiede che OGNI
    // antenato (html, body) abbia un'altezza esplicita perché la percentuale
    // si risolva, altrimenti equivale ad "auto" — su una pagina con poco
    // contenuto (Altro) .app-shell restava più basso del viewport reale e
    // il "flex-1 justify-center" delle pagine corte (Altro, Allenamento) non
    // aveva spazio in cui centrarsi, lasciando lo sfondo vuoto sotto la tab
    // bar. 100dvh è ancorato al viewport reale, stesso pattern già usato in
    // app/login/page.tsx e affini.
    <div className="app-shell flex min-h-[100dvh] flex-1 flex-col md:flex-row">
      <Sidebar logoutSlot={logoutForm} />
      <div className="flex flex-1 flex-col">
        {/* z-30: senza stacking context su <main>, a pari z-20 le barre dei form
            (flex item, z-index valido anche con md:static) le passavano sopra. */}
        <div className="sticky top-0 z-30 hidden items-center justify-end gap-2 border-b border-border bg-surface/80 px-4 py-3 backdrop-blur-md sm:px-6 md:flex">
          <PrivacyToggle />
          <ThemeToggle />
          {areaPubblicaLink}
        </div>
        {isTester(user.email) && (
          <div role="status" className="border-b border-border bg-surface px-4 py-2 text-sm text-muted sm:px-6">
            Sei collegato come <span className="font-medium text-foreground">{user.email}</span>, l&apos;account tester in
            sola lettura: puoi guardare ma non caricare o modificare. Esci e rientra con il tuo account.
          </div>
        )}
        <main className="app-page-content animate-fade-in flex flex-1 flex-col px-4 pb-[calc(var(--app-tabbar-height)+max(env(safe-area-inset-bottom),20px)+1rem)] sm:px-6 md:pt-6 md:pb-6">
          {children}
        </main>
      </div>
      <ParlaFlottante />
      <AvvioSullaHome />
      <RefreshAlRitorno />
      <PullToRefresh />
      <ToastHost />
      <FeedbackProvider owner={isOwner(user.email)} />
      <AssistenteHost />
      <AvvioRadar />
    </div>
  );
}
