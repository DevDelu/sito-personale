import type { CellValue } from "exceljs";

// Una cella di Excel non è sempre un valore semplice: le formule portano il
// risultato in `result`, i testi con formattazione mista arrivano a pezzi in
// `richText`, i collegamenti tengono il testo in `text`.
export function valoreCella(value: CellValue): CellValue {
  if (value && typeof value === "object" && "result" in value) return value.result as CellValue;
  return value;
}

export function testoCella(value: CellValue): string {
  const v: unknown = valoreCella(value);
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText.map((pezzo: { text?: string }) => pezzo.text ?? "").join("").trim();
    }
    // Un collegamento può avere a sua volta un testo formattato.
    if ("text" in v) return testoCella(v.text as CellValue);
    return "";
  }
  return String(v).trim();
}
