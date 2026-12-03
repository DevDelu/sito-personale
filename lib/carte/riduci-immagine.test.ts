import { test } from "node:test";
import assert from "node:assert/strict";
import { misureRidotte, riduciImmagine } from "./riduci-immagine.ts";

test("il lato lungo scende al massimo mantenendo le proporzioni", () => {
  assert.deepEqual(misureRidotte(3024, 4032), { larghezza: 1200, altezza: 1600 });
  assert.deepEqual(misureRidotte(800, 600), { larghezza: 800, altezza: 600 });
});

test("un file già leggero passa com'è, uno pesante illeggibile dà un messaggio", async () => {
  const leggero = new File([new Uint8Array(10)], "a.png", { type: "image/png" });
  assert.equal(await riduciImmagine(leggero), leggero);
  const pesante = new File([new Uint8Array(2 * 1024 * 1024)], "b.heic");
  assert.ok("error" in (await riduciImmagine(pesante)));
});
