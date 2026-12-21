import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chiaveLimite } from "./rate-limit-chiave.ts";

test("la chiave non contiene l'IP né l'email in chiaro", () => {
  const k = chiaveLimite("login-ip", "203.0.113.7");
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.ok(!k.includes("203.0.113.7"));
  assert.notEqual(chiaveLimite("login-email", "a@b.it"), chiaveLimite("login-ip", "a@b.it"));
});

test("la funzione SQL conta in modo atomico e solo il server la può chiamare", () => {
  const sql = readFileSync(join(import.meta.dirname, "../supabase/036_rate_limit.sql"), "utf8");
  assert.match(sql, /on conflict \(chiave, finestra_inizio\)\s+do update set contatore = rate_limit\.contatore \+ 1/);
  assert.match(sql, /revoke execute on function rate_limit_conta\(text, integer, integer\) from public, anon, authenticated/);
  assert.match(sql, /alter table rate_limit enable row level security/);
});

test("login, reset, contatti, assistente e Telegram usano il limite condiviso", () => {
  const radice = join(import.meta.dirname, "..");
  for (const [file, prefisso] of [
    ["app/login/actions.ts", "login-ip"],
    ["app/login/actions.ts", "reset-request"],
    ["app/[locale]/contact-actions.ts", "contact"],
    ["app/api/assistente/parla/route.ts", "assistente-parla"],
    ["app/api/telegram/webhook/route.ts", "telegram"],
  ]) {
    assert.match(readFileSync(join(radice, file), "utf8"), new RegExp(`limiteCondiviso\\("${prefisso}"`), file);
  }
});
