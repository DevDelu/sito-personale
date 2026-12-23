import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

// Occhio (nascondi importi) e sole/luna, vicini nella barra in alto.
export function ComandiTesta() {
  return (
    <>
      <ThemeToggle app />
      <PrivacyToggle />
    </>
  );
}
