"use client";

import { MAX_DOCUMENTO } from "./modello";

// Estrazione del testo dei documenti nel browser: al server arriva solo il
// testo (Budget Vercel, e il file non lascia il computer). Le librerie si
// caricano solo quando serve, non pesano sulla pagina.
export async function estraiTesto(file: File): Promise<string> {
  const nome = file.name.toLowerCase();
  if (nome.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let testo = "";
    for (let i = 1; i <= pdf.numPages && testo.length < MAX_DOCUMENTO; i++) {
      const pagina = await pdf.getPage(i);
      const contenuto = await pagina.getTextContent();
      testo += contenuto.items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n\n";
    }
    return testo;
  }
  if (nome.endsWith(".docx")) {
    // Il campo "browser" di mammoth sostituisce i moduli Node con quelli per il browser.
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  }
  return await file.text();
}
