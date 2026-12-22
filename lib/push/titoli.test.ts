import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// 22/12/2026: su iPhone si leggeva "Radar" e subito sotto "from Radar". La seconda
// riga la mette iOS e non si può togliere, quindi il titolo non ripete il nome.
test("nessuna notifica ha come titolo il nome dell'app", () => {
  const file = ["app", "lib"].flatMap((d) =>
    readdirSync(d, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test.")).map((f) => `${d}/${f}`),
  );
  const mandano = file.filter((f) => readFileSync(f, "utf8").includes("sendPushToOwner("));
  assert.ok(mandano.length > 3);
  for (const f of [...mandano, "public/sw.js"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /(title: |title \|\| )["'`]Radar["'`]/, f);
  }
});
