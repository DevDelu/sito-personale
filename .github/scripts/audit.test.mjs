import { test } from "node:test";
import assert from "node:assert/strict";
import { bloccanti } from "./audit.mjs";

const report = (severity, url) => ({
  vulnerabilities: { pkg: { via: [{ severity, url, title: "x" }, "altro"] } },
});

test("alta o critica blocca", () => {
  assert.equal(bloccanti(report("high", "https://github.com/advisories/GHSA-a"), {}).length, 1);
  assert.equal(bloccanti(report("critical", "https://github.com/advisories/GHSA-b"), {}).length, 1);
});

test("moderata non blocca", () => {
  assert.equal(bloccanti(report("moderate", "https://github.com/advisories/GHSA-c"), {}).length, 0);
});

test("un'eccezione motivata non blocca", () => {
  assert.equal(bloccanti(report("high", "https://github.com/advisories/GHSA-d"), { "GHSA-d": "motivo" }).length, 0);
});
