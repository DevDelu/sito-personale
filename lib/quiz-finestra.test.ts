import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Le sezioni della home hanno un'animazione con `transform`: una finestra "fixed" montata
// al loro interno non copre lo schermo.
test("la finestra del quiz è montata con un portal, fuori dalla sezione", () => {
  const sorgente = readFileSync(new URL("../components/quiz/QuizLauncher.tsx", import.meta.url), "utf8");
  assert.match(sorgente, /createPortal\(\s*<QuizGame/);
  assert.match(sorgente, /querySelector\("\.site-public"\)/);
});
