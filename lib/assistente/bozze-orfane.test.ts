import { test } from "node:test";
import assert from "node:assert/strict";
import { conBozzeVisibili } from "./bozze-orfane.ts";

function registro() {
  const chiamate: string[][] = [];
  return { chiamate, annulla: async (ids: string[]) => void chiamate.push(ids) };
}

test("se il turno fallisce dopo aver creato la bozza, la bozza viene annullata", async () => {
  const bozze: { id: string }[] = [];
  const { chiamate, annulla } = registro();
  await assert.rejects(
    conBozzeVisibili(bozze, annulla, async () => {
      bozze.push({ id: "a" });
      throw new Error("429");
    }),
    /429/
  );
  assert.deepEqual(chiamate, [["a"]]);
});

test("si annullano solo le bozze i cui bottoni non sono partiti", async () => {
  const bozze = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const { chiamate, annulla } = registro();
  await assert.rejects(
    conBozzeVisibili(bozze, annulla, async (mostrata) => {
      mostrata("a");
      throw new Error("invio fallito");
    }),
    /invio fallito/
  );
  assert.deepEqual(chiamate, [["b", "c"]]);
});

test("turno riuscito: non si annulla niente", async () => {
  const { chiamate, annulla } = registro();
  await conBozzeVisibili([{ id: "a" }], annulla, async (mostrata) => mostrata("a"));
  assert.deepEqual(chiamate, []);
});

test("se anche l'annullamento fallisce resta l'errore originale", async (t) => {
  t.mock.method(console, "error", () => {});
  await assert.rejects(
    conBozzeVisibili(
      [{ id: "a" }],
      async () => {
        throw new Error("database");
      },
      async () => {
        throw new Error("429");
      }
    ),
    /429/
  );
});
