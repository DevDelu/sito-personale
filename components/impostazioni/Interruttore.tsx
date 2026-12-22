// Riga con interruttore on/off in stile iOS, a tutta larghezza.
export function Interruttore({
  etichetta,
  attivo,
  occupato = false,
  onCambia,
}: {
  etichetta: string;
  attivo: boolean;
  occupato?: boolean;
  onCambia: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={attivo}
      disabled={occupato}
      onClick={onCambia}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="text-[17px] md:text-sm">{etichetta}</span>
      <span
        aria-hidden
        className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full transition-colors duration-200 motion-reduce:transition-none ${attivo ? "bg-accent" : "bg-border"}`}
      >
        <span
          className={`absolute left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${attivo ? "translate-x-5" : "translate-x-0"}`}
        />
      </span>
    </button>
  );
}
