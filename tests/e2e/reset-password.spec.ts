import { test, expect } from "@playwright/test";

// Da visitatore (nessuna sessione di recupero, come con un link scaduto) la
// pagina lo dice subito e offre le due vie d'uscita, senza mostrare il modulo.
test.use({ storageState: { cookies: [], origins: [] } });

test("/reset-password senza sessione offre un nuovo link e il ritorno al login", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  for (const [nome, percorso] of [
    ["Richiedi un nuovo link", "/login/recupera-password"],
    ["Torna al login", "/login"],
  ] as const) {
    const link = page.getByRole("link", { name: nome });
    await expect(link).toHaveAttribute("href", percorso);
    const box = await link.boundingBox();
    expect(Math.round(box?.height ?? 0), nome).toBeGreaterThanOrEqual(44);
  }
});
