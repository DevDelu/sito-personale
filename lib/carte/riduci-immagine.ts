// Le Server Action accettano al massimo 1 MB di dati: una foto scattata col
// telefono li supera quasi sempre e il salvataggio veniva rifiutato. La si
// riduce sul telefono, restando sotto il limite anche con gli altri campi.
export const MAX_BYTE_IMMAGINE = 800 * 1024;
const LATO_MAX = 1600;

export function misureRidotte(larghezza: number, altezza: number, latoMax = LATO_MAX) {
  const scala = Math.min(1, latoMax / Math.max(larghezza, altezza));
  return { larghezza: Math.round(larghezza * scala), altezza: Math.round(altezza * scala) };
}

export async function riduciImmagine(file: File): Promise<File | { error: string }> {
  if (file.size <= MAX_BYTE_IMMAGINE) return file;
  try {
    // Le foto verticali del telefono sono ruotate solo nei metadati EXIF.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    for (const [lato, qualita] of [[LATO_MAX, 0.85], [1200, 0.75], [900, 0.65]] as const) {
      const { larghezza, altezza } = misureRidotte(bitmap.width, bitmap.height, lato);
      const tela = document.createElement("canvas");
      tela.width = larghezza;
      tela.height = altezza;
      const ctx = tela.getContext("2d");
      if (!ctx) break;
      // Il JPEG non ha trasparenza: senza fondo le zone vuote diventano nere.
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, larghezza, altezza);
      ctx.drawImage(bitmap, 0, 0, larghezza, altezza);
      const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", qualita));
      if (blob && blob.size <= MAX_BYTE_IMMAGINE) {
        return new File([blob], `${file.name.replace(/\.[^.]*$/, "")}.jpg`, { type: "image/jpeg" });
      }
    }
  } catch {
    // formato che il browser non sa leggere: messaggio qui sotto
  }
  return { error: "Immagine troppo grande: scegline una più leggera." };
}
