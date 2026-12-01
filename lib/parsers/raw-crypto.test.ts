import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCryptoRawCsv } from "./raw-crypto.ts";

const INTESTAZIONE =
  "Timestamp (UTC),Transaction Description,Currency,Amount,To Currency,To Amount,Native Currency,Native Amount,Native Amount (in USD),Transaction Kind,Transaction Hash";

const riga = (descrizione: string, valuta: string, importo: string, quando = "2020-01-05 10:00:00") =>
  `${quando},${descrizione},EUR,${importo},,,${valuta},${importo},,,`;

test("virgole tra virgolette, segno e riga a zero", () => {
  const csv = [INTESTAZIONE, riga('"Bar, ""centrale"""', "EUR", "-4.20"), riga("Rimborso", "EUR", "3"), riga("Nulla", "EUR", "0")].join("\r\n");
  const { righe, errori } = parseCryptoRawCsv(csv);
  assert.deepEqual(errori, []);
  assert.deepEqual(
    righe.map((r) => [r.data, r.descrizioneGrezza, r.tipo, r.importo]),
    [
      ["2020-01-05", 'Bar, "centrale"', "spesa", 4.2],
      ["2020-01-05", "Rimborso", "entrata", 3],
    ]
  );
});

test("valuta diversa, data rotta e colonne mancanti danno un errore leggibile", () => {
  const { righe, errori } = parseCryptoRawCsv(
    [INTESTAZIONE, riga("A", "USD", "-1"), riga("B", "EUR", "-1", "ieri")].join("\n")
  );
  assert.equal(righe.length, 0);
  assert.deepEqual(errori.map((e) => e.riga), [2, 3]);
  assert.equal(parseCryptoRawCsv("a,b\n1,2").errori.length, 1);
});
