import { TEMPLATE_ATTIVO } from "@/lib/alimentazione/template-attivo";
import { Apple, Sun, AudioLines, UserRound, WandSparkles, Bell, Calendar, ChartCandlestick, Dumbbell, Layers, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

export type SidebarSubsection = { href: string; label: string };

export type SidebarSection = {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  disabled?: boolean;
  // Fuori dai menu, ma le sue pagine funzionano ancora.
  nascosta?: boolean;
  badge?: string;
  subsections?: SidebarSubsection[];
  // Sezioni con uno slot dedicato nella tab bar mobile (5 al massimo: le
  // altre restano raggiungibili solo da "Altro"). Cambiare la selezione è
  // una riga qui, la fonte resta unica per sidebar desktop e tab bar.
  mobileTab?: boolean;
};

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    id: "oggi",
    label: "Oggi",
    icon: Sun,
    href: "/oggi",
    mobileTab: true,
  },
  {
    id: "spese",
    label: "Spese",
    icon: Wallet,
    href: "/spese",
    mobileTab: true,
    subsections: [
      { href: "/spese", label: "Overview" },
      { href: "/spese/gestione", label: "Gestione" },
      { href: "/spese/nuovo", label: "+ Aggiungi" },
    ],
  },
  {
    id: "investimenti",
    label: "Investimenti",
    icon: TrendingUp,
    href: "/investimenti",
    mobileTab: true,
    subsections: [
      { href: "/investimenti", label: "Overview" },
      { href: "/investimenti/gestione", label: "Gestione" },
      { href: "/investimenti/importa", label: "Importa" },
    ],
  },
  {
    id: "carte",
    label: "Carte",
    icon: Layers,
    href: "/carte",
    subsections: [
      { href: "/carte", label: "Overview" },
      { href: "/carte/nuova", label: "+ Aggiungi" },
    ],
  },
  {
    id: "allenamenti",
    label: "Allenamento",
    icon: Dumbbell,
    href: "/allenamenti",
    subsections: [
      { href: "/allenamenti", label: "Overview" },
      { href: "/allenamenti/schede", label: "Le mie schede" },
      { href: "/allenamenti/storico", label: "Storico" },
    ],
  },
  {
    id: "alimentazione",
    label: "Alimentazione",
    icon: Apple,
    href: "/alimentazione",
    subsections: [
      { href: "/alimentazione", label: "Overview" },
      { href: "/alimentazione/gestione", label: "Gestione" },
      ...(TEMPLATE_ATTIVO ? [{ href: "/alimentazione/template", label: "Template settimanale" }] : []),
      { href: "/alimentazione/aggiungi", label: "+ Aggiungi" },
    ],
  },
  {
    id: "agenda",
    label: "Agenda",
    icon: Calendar,
    href: "/agenda",
    mobileTab: true,
    subsections: [
      { href: "/agenda", label: "Calendario" },
      { href: "/agenda/compleanni", label: "Compleanni" },
    ],
  },
  // Tolta dai menu il 22/12/2026 su richiesta di Lorenzo: pagine e progressi
  // restano, per rimetterla basta levare `nascosta` (e la riga in /altro).
  {
    id: "trading",
    label: "Scuola mercati",
    icon: ChartCandlestick,
    href: "/trading",
    nascosta: true,
    subsections: [
      { href: "/trading", label: "Corso" },
      { href: "/trading/glossario", label: "Glossario" },
      { href: "/trading/ripasso", label: "Ripasso" },
      { href: "/trading/laboratorio", label: "Laboratorio" },
    ],
  },
  {
    id: "prompt",
    label: "Prompt Builder",
    icon: WandSparkles,
    href: "/prompt",
  },
  {
    id: "assistente",
    label: "Assistente",
    icon: AudioLines,
    href: "/assistente",
  },
  {
    id: "profilo",
    label: "Profilo",
    icon: UserRound,
    href: "/altro/profilo",
  },
  {
    id: "impostazioni",
    label: "Impostazioni",
    icon: Bell,
    href: "/impostazioni",
  },
];
