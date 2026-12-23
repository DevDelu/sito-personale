import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cercaBase, leggiProdotti, plausibile, scegliProdotto, type RigaBase } from "./ricerca-alimenti.ts";
import { calcolaVoce, cercaVoce, trovaNelCatalogo } from "./pasto-assistente.ts";

const base = JSON.parse(readFileSync(join(import.meta.dirname, "alimenti-base.json"), "utf8")) as RigaBase[];

test("tabella base: valori possibili e niente doppioni", () => {
  assert.ok(base.length > 5000);
  assert.equal(new Set(base.map((r) => r[0].toLowerCase())).size, base.length);
  assert.ok(base.every((r) => r[1] >= 0 && r[1] <= 905 && r.slice(2).every((x) => (x as number) >= 0 && (x as number) <= 100)));
});

test("alimenti comuni: trova quello giusto, cotto o crudo secondo la stima", () => {
  const casi: [string, number, RegExp, number, number][] = [
    ["rice white cooked", 130, /rice/i, 95, 170],
    ["chicken breast roasted", 165, /chicken/i, 130, 220],
    ["apple raw", 52, /apple/i, 45, 70],
    ["banana raw", 89, /banana/i, 80, 100],
    ["egg whole boiled", 155, /egg/i, 120, 200],
    ["pasta cooked", 157, /pasta/i, 110, 200],
    ["salmon cooked", 200, /salmon/i, 130, 260],
    ["cheese parmesan", 400, /parmesan/i, 350, 480],
    ["bread white", 265, /bread/i, 230, 300],
  ];
  for (const [q, stima, nome, da, a] of casi) {
    const r = cercaBase(q, base, stima);
    assert.ok(r && nome.test(r.nome) && r.kcal_100g >= da && r.kcal_100g <= a, `${q}: ${JSON.stringify(r)}`);
  }
  assert.equal(cercaBase("xyzzy", base, 100), null);
  assert.equal(plausibile(360, 130), false);
});

const off = {
  hits: [
    { product_name: "Senza dati", brands: ["Demo"], nutriments: {} },
    { product_name: "Biscotti al cacao", brands: ["Demo Forno"], nutriments: { "energy-kcal_100g": 480, proteins_100g: 7, carbohydrates_100g: 65, fat_100g: 20 } },
    { product_name: "Impossibile", brands: ["Demo Forno"], nutriments: { "energy-kcal_100g": 4800 } },
  ],
};

test("Open Food Facts: scarta i dati impossibili e sceglie per marca e nome", () => {
  const p = leggiProdotti(off);
  assert.deepEqual(p.map((x) => x.nome), ["Biscotti al cacao (Demo Forno)"]);
  assert.equal(leggiProdotti({ products: [{ product_name: "Pasta", brands: "Demo,Altro", nutriments: { "energy-kcal_100g": "359" } }] })[0].nome, "Pasta (Demo)");
  assert.equal(scegliProdotto(p, "biscotti", "demo forno", 470)?.kcal_100g, 480);
  assert.equal(scegliProdotto(p, "biscotti", "altra marca", 470), null);
  assert.equal(scegliProdotto(p, "biscotti", "demo forno", 60), null);
  assert.deepEqual(leggiProdotti("errore"), []);
});

const riso = { id: "r", nome: "Riso", kcal_100g: 350, proteine_100g: 7, carboidrati_100g: 78, grassi_100g: 1 };

test("il catalogo non scambia il risotto o il latte di riso per il riso", () => {
  assert.equal(trovaNelCatalogo("risotto ai funghi", [riso]), null);
  assert.equal(trovaNelCatalogo("latte di riso", [riso], 50), null);
  assert.equal(trovaNelCatalogo("riso basmati", [riso], 350)?.id, "r");
  assert.equal(cercaVoce({ alimento: "riso", grammi: 100, kcal: 350, marca: "Demo" }, [riso]), null);
});

test("un alimento trovato fuori si calcola sulla porzione e si prepara per il catalogo", () => {
  const v = calcolaVoce({ alimento: "biscotti", grammi: 50, kcal: 235 }, [riso], leggiProdotti(off)[0]);
  assert.ok(!("errore" in v));
  assert.deepEqual([v.kcal, v.carboidrati_g, v.stimata, v.nuovo?.nomeCatalogo], [240, 32.5, false, "Biscotti al cacao (Demo Forno)"]);
});
