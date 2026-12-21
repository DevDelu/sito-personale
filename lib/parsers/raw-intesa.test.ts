import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { parseIntesaRawXlsxWorkbook } from "./raw-intesa.ts";

function foglio(...righe: ExcelJS.CellValue[][]) {
  const f = new ExcelJS.Workbook().addWorksheet("movimenti");
  f.addRow(["Intestazione del file"]);
  f.addRow(["Data", "Operazione", "Dettagli", "Conto o carta", "Contabilizzazione", "Categoria", "Valuta", "Importo"]);
  for (const r of righe) f.addRow(r);
  return f;
}

const riga = (importo: ExcelJS.CellValue, data: ExcelJS.CellValue = "5/1/2020") => [
  data, "Operazione di prova", "", "", "", "", "EUR", importo,
];

test("data italiana, importo negativo = spesa, positivo = entrata, zero saltato", () => {
  const { righe, errori } = parseIntesaRawXlsxWorkbook(foglio(riga(-12.5), riga(0), riga("1.234,56")));
  assert.deepEqual(errori, []);
  assert.deepEqual(
    righe.map((r) => [r.data, r.tipo, r.importo, r.dettagliGrezzi]),
    [
      ["2020-01-05", "spesa", 12.5, "Operazione di prova"],
      ["2020-01-05", "entrata", 1234.56, "Operazione di prova"],
    ]
  );
});

test("un importo da formula non perde la virgola dei decimali", () => {
  const { righe } = parseIntesaRawXlsxWorkbook(foglio(riga({ formula: "-10-2.5", result: -12.5 })));
  assert.equal(righe[0].importo, 12.5);
});

test("senza la riga di intestazione c'è un errore e nessun movimento", () => {
  const vuoto = new ExcelJS.Workbook().addWorksheet("x");
  vuoto.addRow(["altro"]);
  const { righe, errori } = parseIntesaRawXlsxWorkbook(vuoto);
  assert.equal(righe.length, 0);
  assert.equal(errori.length, 1);
});

test("un importo numerico con collegamento non diventa dieci volte più grande", () => {
  const cella = { text: -12.5, hyperlink: "https://example.com" } as unknown as ExcelJS.CellValue;
  const { righe } = parseIntesaRawXlsxWorkbook(foglio(riga(cella)));
  assert.equal(righe[0].importo, 12.5);
});

test("una data non valida da formula scarta solo quella riga", () => {
  const rotta = { formula: "A1", result: new Date(Number.NaN) };
  const { righe, errori } = parseIntesaRawXlsxWorkbook(foglio(riga(-1, rotta), riga(-2)));
  assert.equal(righe.length, 1);
  assert.equal(errori.length, 1);
});

test("un importo testuale non in formato italiano è un errore, non cento volte più grande", () => {
  const spezzato = { richText: [{ text: "-12" }, { text: ".50" }] };
  const { righe, errori } = parseIntesaRawXlsxWorkbook(
    foglio(riga("-12.50"), riga(spezzato), riga("1,234.56"), riga("-1.234"), riga("+3,5"), riga("-0.500"))
  );
  assert.deepEqual(righe.map((r) => r.importo), [1234, 3.5]);
  assert.equal(errori.length, 4);
});
