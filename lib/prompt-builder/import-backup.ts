// Import del backup JSON esportato dall'artefatto "Prompt Builder PMO"
// (puro, testabile). Mappa i campi dell'artefatto sulle tabelle pb_* e tiene
// gli id dell'artefatto in `id_esterno`: rilanciare l'import aggiorna le
// righe già importate invece di duplicarle.

import { MAX_DOCUMENTO } from "./modello.ts";

type Grezzo = Record<string, unknown>;

export type RigaProgetto = {
  id_esterno: string;
  nome: string;
  cliente: string | null;
  riservato: boolean;
  obiettivo_perimetro: string | null;
  fase_stato: string | null;
  vincoli: string | null;
  glossario: string | null;
  stile_cliente: string | null;
  note: string | null;
};
export type RigaPersona = {
  id_esterno: string;
  progetto_esterno: string;
  nome: string;
  ruolo: string | null;
  organizzazione: string | null;
  rapporto: string | null;
  note: string | null;
};
export type RigaDocumento = { id_esterno: string; progetto_esterno: string; nome: string; testo: string };
export type RigaCronologia = {
  id_esterno: string;
  progetto_esterno: string | null;
  deliverable: string;
  target: "gemini" | "claude";
  richiesta: string;
  prompt: string;
  created_at: string;
};

export type BackupMappato = {
  profilo: string | null;
  progetti: RigaProgetto[];
  persone: RigaPersona[];
  documenti: RigaDocumento[];
  cronologia: RigaCronologia[];
};

const testo = (v: unknown, max = 5000): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};
const id = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null);
const elenco = (v: unknown): Grezzo[] => (Array.isArray(v) ? v.filter((x): x is Grezzo => !!x && typeof x === "object") : []);

export class BackupNonValido extends Error {}

export function mappaBackup(json: unknown): BackupMappato {
  if (!json || typeof json !== "object" || Array.isArray(json)) throw new BackupNonValido("Il file non è un backup valido.");
  const o = json as Grezzo;
  if (!Array.isArray(o.projects)) throw new BackupNonValido("Nel file non ci sono progetti.");

  const progetti: RigaProgetto[] = [];
  for (const p of elenco(o.projects)) {
    const pid = id(p.id);
    const nome = testo(p.name, 200);
    if (!pid || !nome) continue;
    progetti.push({
      id_esterno: pid,
      nome,
      cliente: testo(p.client, 200),
      riservato: p.restricted === true,
      obiettivo_perimetro: testo(p.goal),
      fase_stato: testo(p.phase),
      vincoli: testo(p.cons),
      glossario: testo(p.glos),
      stile_cliente: testo(p.style),
      note: testo(p.notes),
    });
  }
  const conosciuti = new Set(progetti.map((p) => p.id_esterno));

  const persone: RigaPersona[] = [];
  for (const a of elenco(o.actors)) {
    const aid = id(a.id);
    const pid = id(a.projectId);
    const nome = testo(a.name, 200);
    if (!aid || !pid || !nome || !conosciuti.has(pid)) continue;
    persone.push({
      id_esterno: aid,
      progetto_esterno: pid,
      nome,
      ruolo: testo(a.role, 200),
      organizzazione: testo(a.org, 200),
      rapporto: testo(a.rel, 200),
      note: testo(a.notes, 2000),
    });
  }

  const documenti: RigaDocumento[] = [];
  for (const d of elenco(o.docs)) {
    const did = id(d.id);
    const pid = id(d.projectId);
    const t = testo(d.text, MAX_DOCUMENTO);
    if (!did || !pid || !t || !conosciuti.has(pid)) continue;
    documenti.push({ id_esterno: did, progetto_esterno: pid, nome: testo(d.name, 200) ?? "Documento", testo: t });
  }

  const cronologia: RigaCronologia[] = [];
  for (const h of elenco(o.history)) {
    const hid = id(h.id);
    const prompt = testo(h.prompt, 50_000);
    if (!hid || !prompt) continue;
    const pid = id(h.projectId);
    const quando = typeof h.at === "number" && Number.isFinite(h.at) ? new Date(h.at) : new Date();
    cronologia.push({
      id_esterno: hid,
      progetto_esterno: pid && conosciuti.has(pid) ? pid : null,
      deliverable: testo(h.del, 100) ?? "",
      target: h.target === "claude" ? "claude" : "gemini",
      richiesta: testo(h.ask, 300) ?? "",
      prompt,
      created_at: (Number.isNaN(quando.getTime()) ? new Date() : quando).toISOString(),
    });
  }

  return { profilo: testo(o.me, 1000), progetti, persone, documenti, cronologia };
}
