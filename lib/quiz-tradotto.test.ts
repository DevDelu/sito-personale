import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const leggi = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const it = JSON.parse(leggi("messages/it.json")).Quiz;
const en = JSON.parse(leggi("messages/en.json")).Quiz;

test("il quiz ha le stesse chiavi in italiano e in inglese", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(it).sort());
});

test("nessun testo italiano del quiz scritto a mano nei componenti", () => {
  for (const nome of ["QuizSection", "QuizLauncher", "QuizGame", "NicknameForm", "Leaderboard"]) {
    const sorgente = leggi(`components/quiz/${nome}.tsx`).replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
    for (const testo of Object.values<string>(it).filter((v) => v.includes(" "))) {
      assert.ok(!sorgente.includes(testo), `${nome}: "${testo}"`);
    }
    assert.match(sorgente, /useTranslations\("Quiz"\)/, nome);
  }
});
