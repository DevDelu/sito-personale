import { test } from "node:test";
import assert from "node:assert/strict";
import { cronAutorizzato, rifiutaSeNonCron } from "./auth.ts";

test("secret assente: sempre rifiutato, anche senza header", () => {
  assert.equal(cronAutorizzato(null, undefined), false);
  assert.equal(cronAutorizzato("Bearer ", undefined), false);
  assert.equal(cronAutorizzato("Bearer undefined", undefined), false);
});

test("secret vuota: rifiutato", () => {
  assert.equal(cronAutorizzato("Bearer ", ""), false);
  assert.equal(cronAutorizzato(null, ""), false);
});

test("secret presente: header corretto accettato", () => {
  assert.equal(cronAutorizzato("Bearer abc123", "abc123"), true);
});

test("secret presente: header mancante o sbagliato rifiutato", () => {
  assert.equal(cronAutorizzato(null, "abc123"), false);
  assert.equal(cronAutorizzato("Bearer abc124", "abc123"), false);
  assert.equal(cronAutorizzato("abc123", "abc123"), false);
  assert.equal(cronAutorizzato("Bearer abc1234", "abc123"), false);
});

test("rifiutaSeNonCron legge CRON_SECRET dall'ambiente", () => {
  const prima = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    const senza = rifiutaSeNonCron(new Request("http://x/api/cron/y"));
    assert.equal(senza?.status, 401);

    process.env.CRON_SECRET = "s3";
    const ok = rifiutaSeNonCron(
      new Request("http://x/api/cron/y", { headers: { authorization: "Bearer s3" } }),
    );
    assert.equal(ok, null);
    const ko = rifiutaSeNonCron(new Request("http://x/api/cron/y"));
    assert.equal(ko?.status, 401);
  } finally {
    if (prima === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prima;
  }
});

test("ogni route dei cron di vercel.json risponde 401 senza CRON_SECRET (usa rifiutaSeNonCron)", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  const radice = join(import.meta.dirname, "../..");
  const { crons } = JSON.parse(readFileSync(join(radice, "vercel.json"), "utf8")) as { crons: { path: string }[] };
  assert.ok(crons.length > 0);
  for (const { path } of crons) {
    const file = join(radice, "app", path, "route.ts");
    assert.ok(existsSync(file), file);
    assert.match(readFileSync(file, "utf8"), /rifiutaSeNonCron\(/, path);
  }
});
