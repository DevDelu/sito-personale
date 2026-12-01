import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { parseImportExcel } from "./import-excel.ts";

const INTESTAZIONE = [
  "tipo", "data", "importo", "categoria", "titolo", "descrizione", "nominativo", "dettaglio", "fonte",
];

async function file(...righe: ExcelJS.CellValue[][]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const foglio = wb.addWorksheet("dati");
  foglio.addRow(INTESTAZIONE);
  for (const r of righe) foglio.addRow(r);
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

const riga = (modifiche: Record<number, ExcelJS.CellValue> = {}) => {
  const base: ExcelJS.CellValue[] = ["spesa", "2020-01-15", 12.5, "Altro", "Prova", "", "", "", "intesa"];
  for (const [i, v] of Object.entries(modifiche)) base[Number(i)] = v;
  return base;
};

async function leggi(...righe: ExcelJS.CellValue[][]) {
  const esito = await parseImportExcel(await file(...righe));
  assert.ok(esito.ok);
  return esito;
}

test("una riga corretta viene letta, i campi vuoti diventano null", async () => {
  const { righeValide, errori } = await leggi(riga());
  assert.deepEqual(errori, []);
  assert.deepEqual(righeValide, [
    {
      tipo: "spesa", data: "2020-01-15", importo: 12.5, categoria: "Altro", titolo: "Prova",
      descrizione: null, nominativo: null, dettaglio: null, fonte: "intesa",
    },
  ]);
});

test("un titolo con formattazione mista non diventa [object Object]", async () => {
  const { righeValide } = await leggi(riga({ 4: { richText: [{ text: "Spesa " }, { font: { bold: true }, text: "prova" }] } }));
  assert.equal(righeValide[0].titolo, "Spesa prova");
});

test("le formule valgono il loro risultato", async () => {
  const { righeValide, errori } = await leggi(riga({ 2: { formula: "10+2.5", result: 12.5 } }));
  assert.deepEqual(errori, []);
  assert.equal(righeValide[0].importo, 12.5);
});

test("righe sbagliate: errore con il numero di riga, le altre passano", async () => {
  const { righeValide, errori } = await leggi(
    riga({ 0: "altro" }),
    riga({ 1: "15-01-2020" }),
    riga({ 2: -3 }),
    riga({ 3: "Inventata" }),
    riga({ 8: "banca" }),
    riga()
  );
  assert.equal(righeValide.length, 1);
  assert.deepEqual(errori.map((e) => e.riga), [2, 3, 4, 5, 6]);
});

test("colonne mancanti e file illeggibile fermano l'importazione", async () => {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet("dati").addRow(["tipo", "data"]);
  const senzaColonne = await parseImportExcel((await wb.xlsx.writeBuffer()) as ArrayBuffer);
  assert.equal(senzaColonne.ok, false);
  const rotto = await parseImportExcel(new TextEncoder().encode("non è un file Excel").buffer as ArrayBuffer);
  assert.equal(rotto.ok, false);
});

test("una formula con testo in una cella data scarta la riga (file scritto e riletto)", async () => {
  const wb = new ExcelJS.Workbook();
  const foglio = wb.addWorksheet("dati");
  foglio.addRow(INTESTAZIONE);
  foglio.addRow(riga({ 1: { formula: '"2020-01-15"', result: "2020-01-15" } }));
  foglio.getCell("B2").numFmt = "yyyy-mm-dd";
  const esito = await parseImportExcel((await wb.xlsx.writeBuffer()) as ArrayBuffer);
  assert.ok(esito.ok);
  assert.equal(esito.righeValide.length, 0);
  assert.equal(esito.errori.length, 1);
});

test("un importo testuale con separatore delle migliaia non viene diviso per mille", async () => {
  const { righeValide, errori } = await leggi(riga({ 2: "1.234" }), riga({ 2: "1,234" }), riga({ 2: "12,50" }), riga({ 2: "7.5" }));
  assert.deepEqual(righeValide.map((r) => r.importo), [12.5, 7.5]);
  assert.equal(errori.length, 2);
});
