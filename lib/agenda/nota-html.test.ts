import { test } from "node:test";
import assert from "node:assert/strict";
import { pulisciNotaHtml } from "./nota-html.ts";

test("tiene la formattazione dell'editor", () => {
  const html = "<div><b>Spesa</b> e <i>palestra</i></div><ul><li>uno</li><li>due</li></ul><br>";
  assert.equal(pulisciNotaHtml(html), html);
});

test("toglie gli attributi, anche gli eventi", () => {
  assert.equal(pulisciNotaHtml('<b onclick="alert(1)" style="x">ciao</b>'), "<b>ciao</b>");
});

test("script, stili e iframe spariscono con il loro contenuto", () => {
  assert.equal(pulisciNotaHtml("a<script>alert(1)</script>b<style>*{}</style>c<iframe src=x></iframe>d"), "abcd");
});

test("immagini e link non ammessi diventano solo testo", () => {
  assert.equal(pulisciNotaHtml('<img src=x onerror="alert(1)">foto <a href="javascript:x">qui</a>'), "foto qui");
});

test("un < senza tag resta testo, non HTML", () => {
  assert.equal(pulisciNotaHtml("3 < 5 e <img src=x onerror=alert(1)"), "3 &lt; 5 e &lt;img src=x onerror=alert(1)");
});

test("le entità già presenti restano com'erano", () => {
  assert.equal(pulisciNotaHtml("caff&egrave; &amp; tè"), "caff&egrave; &amp; tè");
});

test("vuoto resta vuoto", () => {
  assert.equal(pulisciNotaHtml(""), "");
});
