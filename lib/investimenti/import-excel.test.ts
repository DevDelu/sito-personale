import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { parseImportExcelInvestimenti } from "./import-excel.ts";

type Celle = Partial<Record<"data" | "quantita" | "prezzo" | "controvalore" | "commissione", ExcelJS.CellValue>>;

// File scritto e riletto davvero, come l'export vero: dati da riga 9, lette per posizione.
async function leggi(...righe: Celle[]) {
  const wb = new ExcelJS.Workbook();
  const foglio = wb.addWorksheet("movimenti");
  righe.forEach((c, i) => {
    const riga = foglio.getRow(9 + i);
    riga.getCell(1).value = "data" in c ? c.data : "05/01/2020";
    riga.getCell(4).value = "Titolo di prova";
    riga.getCell(5).value = "XX0000000000";
    riga.getCell(6).value = "A";
    riga.getCell(7).value = "quantita" in c ? c.quantita : 1;
    riga.getCell(9).value = c.prezzo ?? null;
    riga.getCell(11).value = c.controvalore ?? null;
    riga.getCell(15).value = c.commissione ?? null;
  });
  const esito = await parseImportExcelInvestimenti((await wb.xlsx.writeBuffer()) as ArrayBuffer);
  assert.ok(esito.ok);
  return esito;
}

const formula = (result: number | string | Date) => ({ formula: "A1", result });
const ricco = (...pezzi: string[]) => ({ richText: pezzi.map((text) => ({ text })) });

test("i numeri prodotti da una formula non perdono la virgola dei decimali", async () => {
  const { righeValide, errori } = await leggi({
    quantita: formula(2.5),
    controvalore: formula(-1234.5),
    commissione: formula(2.95),
  });
  assert.deepEqual(errori, []);
  assert.equal(righeValide[0].quantita, 2.5);
  assert.equal(righeValide[0].prezzo_unitario, (1234.5 + 2.95) / 2.5);
});

test("testo formattato, collegamenti e date da formula vengono letti", async () => {
  const { righeValide, errori } = await leggi({
    data: formula(new Date(Date.UTC(2020, 0, 5, 12))),
    quantita: { text: "1,5", hyperlink: "https://example.com" },
    controvalore: ricco("-1.234", ",50"),
    prezzo: 1,
  });
  assert.deepEqual(errori, []);
  assert.deepEqual(
    [righeValide[0].data, righeValide[0].quantita, righeValide[0].prezzo_unitario],
    ["2020-01-05", 1.5, 1234.5 / 1.5]
  );
});

test("il testo in formato italiano resta valido", async () => {
  const { righeValide } = await leggi({ quantita: "1.000", controvalore: "-12,50", commissione: " 0,50 " });
  assert.equal(righeValide[0].quantita, 1000);
  assert.equal(righeValide[0].prezzo_unitario, 13 / 1000);
});

test("un numero testuale ambiguo è un errore di riga, non un importo diverso", async () => {
  const { righeValide, errori } = await leggi(
    { quantita: "2.5" },
    { controvalore: "-1234.50", prezzo: 10 },
    { controvalore: "1,234.56", prezzo: 10 },
    { controvalore: -100, commissione: "2.95" },
    { prezzo: "12.50" },
    { controvalore: { formula: "A1" }, prezzo: 10 },
    { quantita: "0.500" }
  );
  assert.deepEqual(righeValide, []);
  assert.equal(errori.length, 7);
});

test("celle vuote: prezzo di riga come ripiego, commissione zero", async () => {
  const { righeValide, errori } = await leggi({ prezzo: 10, commissione: "-" }, {}, { controvalore: -20, prezzo: "n.d." });
  assert.deepEqual(errori, []);
  assert.deepEqual(righeValide.map((r) => r.prezzo_unitario), [10, null, 20]);
});
