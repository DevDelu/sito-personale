import { test } from "node:test";
import assert from "node:assert/strict";
import { ritmoBudget } from "./budget.ts";

test("resto al giorno contando anche oggi", () => {
  const r = ritmoBudget(1240, 958, "2026-12-21");
  assert.equal(r.giorniRimasti, 11);
  assert.equal(r.residuo, 282);
  assert.equal(r.perGiorno, 25.63);
  assert.equal(r.attesoAOggi, 840);
  assert.equal(r.scarto, 118);
});

test("budget sforato: niente al giorno, quota oltre 1", () => {
  const r = ritmoBudget(500, 620, "2026-02-28");
  assert.equal(r.giorniRimasti, 1);
  assert.equal(r.perGiorno, 0);
  assert.equal(r.residuo, -120);
  assert.ok(r.quota > 1);
});
