import { test } from "node:test";
import assert from "node:assert/strict";
import { dateDaCalendario, giorniInteriDaOrari, giornoDopoLaFine, normalizzaEvento, ultimoGiorno } from "./giorni-interi.ts";

const intero = (data_inizio: string, data_fine: string) => ({ data_inizio, data_fine, tutto_il_giorno: true });

test("un evento di un giorno arrivato da Google non occupa il giorno dopo", () => {
  const e = normalizzaEvento(intero("2026-03-10T00:00:00+00:00", "2026-03-11T00:00:00+00:00"));
  assert.equal(e.data_fine, "2026-03-10T23:59:59.999Z");
});

test("gli eventi creati nell'app restano uguali, e convertire due volte non toglie giorni", () => {
  const app = intero("2026-03-10T00:00:00+00:00", "2026-03-14T23:59:59.999+00:00");
  assert.equal(ultimoGiorno(app.data_inizio, app.data_fine), "2026-03-14");
  const due = normalizzaEvento(normalizzaEvento(app));
  assert.equal(due.data_fine, "2026-03-14T23:59:59.999Z");
});

test("a Google e al calendario va il giorno dopo l'ultimo, anche a cavallo di mese", () => {
  assert.equal(giornoDopoLaFine("2026-03-10T00:00:00.000Z", "2026-03-14T23:59:59.999Z"), "2026-03-15");
  assert.equal(giornoDopoLaFine("2026-02-28T00:00:00.000Z", "2026-02-28T23:59:59.999Z"), "2026-03-01");
  assert.equal(giornoDopoLaFine("2026-03-10T00:00:00.000Z", "2026-03-11T00:00:00.000Z"), "2026-03-11");
});

test("una riga con inizio e fine a mezzanotte dello stesso giorno resta quel giorno", () => {
  assert.equal(ultimoGiorno("2026-03-10T00:00:00Z", "2026-03-10T00:00:00Z"), "2026-03-10");
});

test("le righe del vecchio trascinamento (mezzanotte italiana in UTC) restano nel giorno scelto", () => {
  // Un giorno solo, con l'ora solare: inizio e fine alle 23:00 UTC del giorno prima.
  const uno = normalizzaEvento(intero("2026-03-11T23:00:00+00:00", "2026-03-11T23:00:00+00:00"));
  assert.deepEqual(uno, intero("2026-03-12T00:00:00.000Z", "2026-03-12T23:59:59.999Z"));
  // Più giorni, con l'ora legale: la fine esclusa cade già sull'ultimo giorno.
  const tre = normalizzaEvento(intero("2026-05-11T22:00:00+00:00", "2026-05-14T22:00:00+00:00"));
  assert.deepEqual(tre, intero("2026-05-12T00:00:00.000Z", "2026-05-14T23:59:59.999Z"));
  assert.deepEqual(normalizzaEvento(tre), tre);
});

test("gli eventi con orario non si toccano", () => {
  const e = { data_inizio: "2026-03-10T22:00:00Z", data_fine: "2026-03-11T00:00:00Z", tutto_il_giorno: false };
  assert.equal(normalizzaEvento(e), e);
});

test("trascinare un giorno intero salva il giorno scelto, non quello prima", () => {
  assert.deepEqual(dateDaCalendario("2026-03-12", "2026-03-13"), {
    data_inizio: "2026-03-12T00:00:00.000Z",
    data_fine: "2026-03-12T23:59:59.999Z",
  });
  assert.equal(dateDaCalendario("2026-03-12", "").data_fine, "2026-03-12T23:59:59.999Z");
  assert.equal(dateDaCalendario("2026-03-12", "2026-03-17").data_fine, "2026-03-16T23:59:59.999Z");
});

test("barra rapida: vale il giorno del telefono, anche subito dopo mezzanotte", () => {
  const inizio = new Date(2026, 2, 10, 0, 30);
  const attesi = { data_inizio: "2026-03-10T00:00:00.000Z", data_fine: "2026-03-10T23:59:59.999Z" };
  assert.deepEqual(giorniInteriDaOrari(inizio, new Date(inizio.getTime() + 3600_000)), attesi);
  assert.deepEqual(giorniInteriDaOrari(new Date(2026, 2, 10, 23, 30), new Date(2026, 2, 11, 0, 30)), attesi);
  assert.equal(
    giorniInteriDaOrari(new Date(2026, 2, 10, 12), new Date(2026, 2, 12, 12)).data_fine,
    "2026-03-12T23:59:59.999Z"
  );
});
