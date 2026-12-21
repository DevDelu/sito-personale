import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SECURITY_PASS } from "./security-pass.ts";

test("27 controlli con id unici", () => {
  assert.equal(SECURITY_PASS.length, 27);
  assert.equal(new Set(SECURITY_PASS.map((c) => c.id)).size, 27);
});

test("SECURITY.md elenca gli stessi controlli", () => {
  const md = readFileSync(join(import.meta.dirname, "../../SECURITY.md"), "utf8");
  for (const c of SECURITY_PASS) assert.ok(md.includes(`\`${c.id}\``), c.id);
});
