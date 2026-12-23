import { test } from "node:test";
import assert from "node:assert/strict";
import { altezzaSole } from "../shell/tema.ts";
import { eventiInteri,
  corsie,
  adesso,
  blocchiDelGiorno,
  campiona,
  durata,
  hm,
  momentoDelGiorno,
  riepilogoPortafoglio,
  saluto,
  prossimiGiorni,
  stessoGiornoMesePrima,
  variazione,
} from "./giornata.ts";

const giornoDi = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(iso));

test("il cielo segue il sole, il saluto segue l'ora", () => {
  const momento = (iso: string, ora: number) => momentoDelGiorno(altezzaSole(Date.parse(iso)), ora);
  assert.equal(momento("2026-12-23T08:10:00+01:00", 8.2), "alba");
  assert.equal(momento("2026-12-23T12:00:00+01:00", 12), "giorno");
  assert.equal(momento("2026-12-23T16:50:00+01:00", 16.8), "tramonto");
  assert.equal(momento("2026-12-23T17:45:00+01:00", 17.75), "notte");
  assert.equal(momento("2026-06-21T18:45:00+02:00", 18.75), "giorno");
  assert.deepEqual([4, 8, 16.9, 17.5, 22, 23.5].map(saluto), ["Buonanotte", "Buongiorno", "Buongiorno", "Buonasera", "Buonasera", "Buonanotte"]);
});

test("hm e durata", () => {
  assert.equal(hm(18.75), "18:45");
  assert.equal(hm(9), "09:00");
  assert.equal(durata(1.25), "1h 15m");
  assert.equal(durata(0.5), "30m");
  assert.equal(durata(2), "2h");
  assert.equal(durata(-1), "0m");
});

test("blocchi: eventi con orario e impegni fissi, niente tutto il giorno, niente doppioni", () => {
  const oggi = "2026-12-21";
  const b = blocchiDelGiorno(
    [
      { id: "1", titolo: "Boxe", data_inizio: "2026-12-21T17:30:00Z", data_fine: "2026-12-21T19:00:00Z", tutto_il_giorno: false },
      { id: "2", titolo: "Ferie", data_inizio: "2026-12-21", data_fine: "2026-12-22", tutto_il_giorno: true },
      { id: "3", titolo: "Ieri sera", data_inizio: "2026-12-20T22:00:00Z", data_fine: "2026-12-21T01:00:00Z", tutto_il_giorno: false },
      { id: "4", titolo: "Domani", data_inizio: "2026-12-22T09:00:00Z", data_fine: "2026-12-22T10:00:00Z", tutto_il_giorno: false },
    ],
    [
      { id: "a", titolo: "boxe", orario: "18:30" },
      { id: "b", titolo: "Nuoto", orario: "07:00:00" },
      { id: "c", titolo: "Senza ora", orario: null },
    ],
    oggi,
    giornoDi
  );
  assert.deepEqual(
    b.map((x) => [x.titolo, x.inizio, x.fine]),
    [
      ["Ieri sera", 0, 2],
      ["Nuoto", 7, 8.5],
      ["Boxe", 18.5, 20],
    ]
  );
  assert.ok(b.every((x) => x.colore.startsWith("#")));
});

test("adesso: in corso, prossimo, libero", () => {
  const blocchi = blocchiDelGiorno([], [{ id: "a", titolo: "Boxe", orario: "18:30" }], "2026-12-21", giornoDi);
  const inCorso = adesso(blocchi, 18.75);
  assert.equal(inCorso.tipo, "in-corso");
  assert.equal(inCorso.tipo === "in-corso" && durata(inCorso.rimasto), "1h 15m");
  assert.equal(adesso(blocchi, 10).tipo, "prossimo");
  assert.equal(adesso(blocchi, 21).tipo, "libero");
});

test("prossimi giorni: da domani, in ordine, senza doppioni e senza ripetere gli eventi lunghi", () => {
  const ev = (id: string, titolo: string, a: string, b: string, intero = false) => ({ id, titolo, data_inizio: a, data_fine: b, tutto_il_giorno: intero });
  const r = prossimiGiorni(
    [
      ev("0", "Oggi", "2026-12-23T15:00:00Z", "2026-12-23T16:00:00Z"),
      ev("1", "Ferie", "2026-12-24", "2026-12-28", true),
      ev("2", "Boxe", "2026-12-24T18:30:00Z", "2026-12-24T20:00:00Z"),
      ev("3", "Cena", "2026-12-24T12:00:00Z", "2026-12-24T13:00:00Z"),
      ev("4", "Lontano", "2027-01-20T12:00:00Z", "2027-01-20T13:00:00Z"),
    ],
    // 3 = giovedì: stessa Boxe già in agenda; 5 = sabato.
    [{ id: "a", titolo: "boxe", orario: "19:30", giorno_settimana: 3 }, { id: "b", titolo: "Palestra", orario: "10:00", giorno_settimana: 5 }],
    "2026-12-23",
    (iso) => iso.slice(0, 10)
  );
  assert.deepEqual(r.map((x) => [x.giorno, x.ora, x.titolo]), [
    ["Domani", null, "Ferie"],
    ["Domani", "13:00", "Cena"],
    ["Domani", "19:30", "Boxe"],
    ["Sab 26", "10:00", "Palestra"],
  ]);
});

test("riepilogo portafoglio: valore, plus %, principale e allocazione", () => {
  const r = riepilogoPortafoglio([
    { ticker: "VWCE", nome: "All World", tipo: "etf", valore: 6000, costo: 5000, plus: 1000 },
    { ticker: "NVDA", nome: "Nvidia", tipo: "stock", valore: 1500, costo: 1000, plus: 500 },
    { ticker: "BTC", nome: "Bitcoin", tipo: "crypto", valore: 500, costo: 600, plus: -100 },
    { ticker: "OLD", nome: "Venduto", tipo: "etf", valore: 0, costo: 0, plus: 0 },
    { ticker: "X", nome: "Senza prezzo", tipo: "etf", valore: null, costo: 300, plus: null },
  ]);
  assert.equal(r.valore, 8000);
  assert.equal(r.plus, 1400);
  assert.equal(r.plusPct, 1400 / 6600 * 100);
  assert.equal(r.principale?.ticker, "VWCE");
  assert.equal(r.principale?.quota, 0.75);
  assert.deepEqual(r.allocazione.map((g) => g.etichetta), ["ETF", "Azioni", "Crypto"]);
  assert.equal(riepilogoPortafoglio([]).plusPct, null);
});

test("variazione e stesso giorno del mese prima", () => {
  assert.equal(variazione(90, 100), -10);
  assert.equal(variazione(10, 0), null);
  assert.deepEqual(stessoGiornoMesePrima("2026-03-31"), { inizio: "2026-02-01", fine: "2026-02-28" });
  assert.deepEqual(stessoGiornoMesePrima("2026-01-15"), { inizio: "2025-12-01", fine: "2025-12-15" });
});

test("campiona tiene primo e ultimo", () => {
  const s = Array.from({ length: 100 }, (_, i) => i);
  const c = campiona(s, 10);
  assert.equal(c.length, 10);
  assert.equal(c[0], 0);
  assert.equal(c[9], 99);
  assert.equal(campiona([1, 2], 10).length, 2);
});

test("un evento con inizio e fine uguali resta in agenda per mezz'ora", () => {
  const giornoDi = (iso: string) => iso.slice(0, 10);
  const e = { id: "1", titolo: "Sentire Vale", data_inizio: "2026-12-23T15:00:00Z", data_fine: "2026-12-23T15:00:00Z", tutto_il_giorno: false };
  const [b] = blocchiDelGiorno([e], [], "2026-12-23", giornoDi);
  assert.deepEqual([b.inizio, b.fine], [16, 16.5]);
});

test("eventi di tutto il giorno: solo quelli che coprono oggi", () => {
  const e = (titolo: string, da: string, a: string) => ({ id: titolo, titolo, data_inizio: `${da}T00:00:00.000Z`, data_fine: `${a}T23:59:59.999Z`, tutto_il_giorno: true });
  assert.deepEqual(eventiInteri([e("Ferie", "2026-12-22", "2026-12-24"), e("Ieri", "2026-12-22", "2026-12-22")], "2026-12-23"), ["Ferie"]);
});

test("impegni accavallati: corsie diverse, e la corsia si riusa quando si libera", () => {
  const b = (id: string, inizio: number, fine: number) => ({ id, titolo: id, inizio, fine, tipo: "evento" as const, colore: "", href: "" });
  const r = corsie([b("a", 16, 17.5), b("b", 16.5, 18), b("c", 17.5, 19), b("d", 20, 22)]);
  assert.deepEqual([...r.corsia].sort(), [["a", 0], ["b", 1], ["c", 0], ["d", 0]]);
  assert.equal(r.totale, 2);
  assert.equal(corsie([]).totale, 1);
});
