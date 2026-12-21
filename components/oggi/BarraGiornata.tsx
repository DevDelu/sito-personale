import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavGiornata } from "./NavGiornata";

// Barra in alto della home Oggi e delle sue sezioni (solo telefono) più le pillole delle sezioni.
export function BarraGiornata() {
  return (
    <>
      <div data-fb-area="oggi.giornata.barra" className="flex items-center justify-between pt-1 md:hidden">
        <span className="flex items-center gap-2 text-[17px] font-bold">
          <span
            aria-hidden="true"
            className="h-[26px] w-[26px] rounded-[9px]"
            style={{ background: "conic-gradient(#3a6ff0,#1fa67a,#f2b33d,#ec5a6a,#3a6ff0)" }}
          />
          Radar
        </span>
        <span className="flex items-center gap-2">
          <PrivacyToggle />
          <ThemeToggle />
        </span>
      </div>
      <NavGiornata />
    </>
  );
}
