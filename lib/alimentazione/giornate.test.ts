import { test } from "node:test";
import assert from "node:assert/strict";
import { giornate, giornatePassate, giornoDaMostrare, indirizzoGiorno, mediaGiornate, nomeGiorno, periodo, quoteMacro } from "./giornate.ts";

const OGGI = "2026-12-24";
const p = (data: string, alimento_nome: string, kcal: number, proteine_g = 0, carboidrati_g = 0, grassi_g = 0) => ({
  data, alimento_nome, kcal, proteine_g, carboidrati_g, grassi_g,
});

test("il giorno dell'indirizzo vale solo se esiste e non è futuro", () => {
  assert.equal(giornoDaMostrare("2026-12-20", OGGI), "2026-12-20");
  for (const no of [undefined, "", "ieri", "2026-02-30", "2026-13-01", "2026-12-25"]) assert.equal(giornoDaMostrare(no, OGGI), OGGI);
  assert.equal(indirizzoGiorno(OGGI, OGGI), "/alimentazione");
  assert.equal(indirizzoGiorno("2026-12-20", OGGI), "/alimentazione?giorno=2026-12-20");
});

test("il periodo contiene il giorno e resta fermo spostandosi al suo interno", () => {
  assert.deepEqual(periodo(OGGI, OGGI, 7), { da: "2026-12-18", a: OGGI });
  assert.deepEqual(periodo("2026-12-18", OGGI, 7), { da: "2026-12-18", a: OGGI });
  assert.deepEqual(periodo("2026-12-17", OGGI, 7), { da: "2026-12-11", a: "2026-12-17" });
  assert.deepEqual(periodo(OGGI, OGGI, 30), { da: "2026-11-25", a: OGGI });
});

test("giornate vuote comprese, ma fuori dalla media", () => {
  const g = giornate([p("2026-12-22", "Riso", 100, 10), p("2026-12-22", "Uova", 200, 20), p("2026-12-24", "Pane", 500, 10)], "2026-12-22", OGGI);
  assert.deepEqual(g.map((x) => [x.data, x.kcal, x.registrata]), [["2026-12-22", 300, true], ["2026-12-23", 0, false], ["2026-12-24", 500, true]]);
  const m = mediaGiornate(g)!;
  assert.equal(m.giorni, 2);
  assert.equal(m.kcal, 400);
  assert.equal(m.proteine_g, 20);
  assert.equal(mediaGiornate(g.slice(1, 2)), null);
});

test("quote delle calorie: somma 1, zero senza macro", () => {
  assert.deepEqual(quoteMacro({ proteine_g: 9, carboidrati_g: 9, grassi_g: 8 }), { proteine: 0.25, carboidrati: 0.25, grassi: 0.5 });
  assert.deepEqual(quoteMacro({ proteine_g: 0, carboidrati_g: 0, grassi_g: 0 }), { proteine: 0, carboidrati: 0, grassi: 0 });
});

test("giornate passate: solo prima del giorno, dalla più recente, senza nomi doppi", () => {
  const g = giornatePassate([p("2026-12-20", "Riso", 100), p("2026-12-22", "Uova", 50), p("2026-12-22", "Uova", 50), p(OGGI, "Pane", 1)], OGGI, 5);
  assert.deepEqual(g, [{ data: "2026-12-22", kcal: 100, alimenti: ["Uova"] }, { data: "2026-12-20", kcal: 100, alimenti: ["Riso"] }]);
});

test("nomi dei giorni", () => {
  assert.equal(nomeGiorno(OGGI, OGGI), "Oggi");
  assert.equal(nomeGiorno("2026-12-23", OGGI), "Ieri");
  assert.equal(nomeGiorno("2026-12-21", OGGI), "lunedì 21 dicembre");
});
