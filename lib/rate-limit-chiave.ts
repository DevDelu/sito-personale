import { createHash } from "node:crypto";

// Chiave del rate limit condiviso: hash di prefisso + identità (IP o email),
// così nel database non finiscono IP ed email in chiaro.
export function chiaveLimite(prefisso: string, identita: string): string {
  return createHash("sha256").update(`${prefisso}:${identita}`).digest("hex");
}
