"use client";

import { leggiBusta, type Elemento } from "./parser";
import type { Busta } from "./tipi";

const MAX_BYTE = 5 * 1024 * 1024;

// Tutto nel browser: il PDF contiene IBAN e codice fiscale e non deve partire
// (e così non costa CPU su Vercel). La libreria si carica solo quando serve.
export async function leggiPdf(file: File): Promise<Busta> {
  if (file.size > MAX_BYTE) throw new Error("File troppo grande per essere una busta paga.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const lavoro = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await lavoro.promise;
    const elementi: Elemento[] = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 10); p++) {
      const pagina = await pdf.getPage(p);
      const { width, height } = pagina.getViewport({ scale: 1 });
      for (const i of (await pagina.getTextContent()).items) {
        if (!("str" in i) || !i.str.trim()) continue;
        const x = i.transform[4] / width;
        elementi.push({ pagina: p, x, fine: x + i.width / width, y: 1 - i.transform[5] / height, testo: i.str });
      }
    }
    return leggiBusta(elementi);
  } finally {
    void lavoro.destroy();
  }
}
