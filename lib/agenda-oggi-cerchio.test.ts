import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("agenda su telefono: il cerchio di oggi è tondo e il giorno resta largo 44px", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const telefono = css.slice(css.indexOf("/* Tema FullCalendar"));
  const regole = [...telefono.matchAll(/\.agenda-calendar \.fc-day-today \.fc-daygrid-day-number \{([^}]*)\}/g)];
  assert.equal(regole.length, 2);
  assert.match(regole[1][1], /min-width: 44px/);
  assert.match(regole[1][1], /radial-gradient\(circle/);
});
