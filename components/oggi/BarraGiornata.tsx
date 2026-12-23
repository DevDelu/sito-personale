import { ComandiTesta } from "@/components/shell/ComandiTesta";
import { NavGiornata } from "./NavGiornata";

// Barra in alto della home Oggi e delle sue sezioni (solo telefono) più le pillole delle sezioni.
export function BarraGiornata() {
  return (
    <>
      <div data-fb-area="oggi.giornata.barra" className="flex items-center justify-between pt-1 md:hidden">
        <span className="app-nome">Radar</span>
        <span className="flex items-center gap-2">
          <ComandiTesta />
        </span>
      </div>
      <NavGiornata />
    </>
  );
}
