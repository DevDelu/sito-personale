import { test, expect } from "@playwright/test";

// Con "Riduci movimento" la home rendeva un HTML diverso da quello del server:
// errore di idratazione (in produzione si perdeva il tema scuro) ed elementi
// rimasti con lo stile di partenza dell'animazione.
test.use({ storageState: { cookies: [], origins: [] } });

for (const [percorso, lingua] of [["/", "it-IT"], ["/en", "en-US"], ["/progetti/radar", "it-IT"]] as const) {
  test.describe(percorso, () => {
    test.use({ colorScheme: "dark", locale: lingua });

    test(`${percorso}: con riduci movimento nessun errore e il tema resta scuro`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errori: string[] = [];
      page.on("pageerror", (e) => errori.push(e.message));
      page.on("console", (m) => {
        if (/hydrat/i.test(m.text()) && m.type() === "error") errori.push(m.text());
      });
      await page.goto(percorso, { waitUntil: "networkidle" });
      await expect(page.locator("h1:not([aria-hidden])")).toHaveCount(1);
      expect(errori).toEqual([]);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      // La copia colorata dietro al titolo non deve vedersi.
      if (percorso.startsWith("/progetti")) return;
      await expect(page.locator('h1[aria-hidden="true"]')).toBeHidden();
      // La card del quiz, scorrendo, deve vedersi per intero.
      const card = page.locator("div.rounded-2xl.border-2").first();
      await card.scrollIntoViewIfNeeded();
      await expect(card).toHaveCSS("opacity", "1");
    });
  });
}
