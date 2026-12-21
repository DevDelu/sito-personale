// Dalla 037 le viste nuove devono girare con i permessi di chi le interroga
// (security_invoker): senza, ignorano la RLS delle tabelle e la chiave anon
// pubblica può leggerle. Vedi supabase/037_accessi_ruoli_api.sql.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { numeroMigration } from "./migration-grant.ts";

const DIR = join(import.meta.dirname, "../../supabase");

test("dalla 037 ogni vista creata ha security_invoker", () => {
  const problemi: string[] = [];
  for (const f of readdirSync(DIR)) {
    const n = numeroMigration(f);
    if (n === null || n < 37) continue;
    const sql = readFileSync(join(DIR, f), "utf8").replace(/--.*$/gm, "").toLowerCase();
    const re = /create\s+(?:or\s+replace\s+)?view\s+(?:public\.)?([a-z_][a-z0-9_]*)([^;]*)/g;
    for (let m = re.exec(sql); m; m = re.exec(sql)) {
      if (!/security_invoker\s*=\s*true/.test(m[2])) problemi.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual(problemi, []);
});

test("la 037 chiude le cinque viste private e lascia solo la classifica", () => {
  const sql = readFileSync(join(DIR, "037_accessi_ruoli_api.sql"), "utf8");
  for (const v of ["spese_con_categoria", "depositi_con_categoria", "movimenti_con_categoria", "transazioni_con_asset", "v_collection_current"]) {
    assert.match(sql, new RegExp(`alter view public\\.${v}\\s+set \\(security_invoker = true\\)`), v);
  }
  assert.match(sql, /c\.relname <> 'quiz_leaderboard'/);
});
