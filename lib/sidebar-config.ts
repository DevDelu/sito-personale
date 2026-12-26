import { Apple, Sun, AudioLines, Ellipsis, Calendar, ChartCandlestick, Dumbbell, HeartPulse, Layers, NotebookPen, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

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

// Stesso ordine delle pillole su telefono (NavGiornata): giornata, soldi, corpo, resto.
export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    id: "oggi",
    label: "Oggi",
    icon: Sun,
    href: "/oggi",
    mobileTab: true,
  },
  {
    id: "agenda",
    label: "Agenda",
    icon: Calendar,
    href: "/agenda",
    mobileTab: true,
  },
  {
    id: "spese",
    label: "Spese",
    icon: Wallet,
    href: "/spese",
    mobileTab: true,
  },
  {
    id: "investimenti",
    label: "Investimenti",
    icon: TrendingUp,
    href: "/investimenti",
    mobileTab: true,
  },
  {
    id: "alimentazione",
    label: "Alimentazione",
    icon: Apple,
    href: "/alimentazione",
  },
  {
    id: "allenamenti",
    label: "Allenamenti",
    icon: Dumbbell,
    href: "/allenamenti",
  },
  {
    id: "salute",
    label: "Salute",
    icon: HeartPulse,
    href: "/oggi/salute",
  },
  {
    id: "diario",
    label: "Diario",
    icon: NotebookPen,
    href: "/oggi/diario",
  },
  {
    id: "carte",
    label: "Collezione",
    icon: Layers,
    href: "/oggi/collezione",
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
    id: "assistente",
    label: "Assistente",
    icon: AudioLines,
    href: "/assistente",
  },
  // Importa, schede, compleanni, profilo, impostazioni, chiavi: tutto da qui, come su telefono.
  {
    id: "altro",
    label: "Altro",
    icon: Ellipsis,
    href: "/altro",
  },
];
