import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

// Il nome del pulsante del tema segue la lingua della pagina (screen reader).
for (const [percorso, lingua, nome] of [
  ["/", "it-IT", /^Attiva tema (chiaro|scuro)$/],
  ["/en", "en-US", /^Switch to (light|dark) theme$/],
] as const) {
  test.describe(percorso, () => {
    test.use({ locale: lingua });
    test(`${percorso}: il pulsante del tema ha il nome nella lingua della pagina`, async ({ page }) => {
      await page.goto(percorso);
      await expect(page.getByRole("button", { name: nome })).toHaveCount(1);
    });
  });
}
