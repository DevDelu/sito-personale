import { test, expect, type Page } from "@playwright/test";

// Ogni pagina privata, aperta dal tester in sola lettura su un iPhone
// (390×844). Solo asserzioni strutturali: mai su importi o contenuti, che
// sono dati reali.
const PAGINE = [
  "/prompt",
  "/spese",
  "/spese/gestione",
  "/spese/importa",
  "/spese/regole",
  "/spese/attesi",
  "/oggi/salute",
  "/spese/ricorrenti",
  "/oggi/collezione",
  "/oggi/diario",
  "/spese/nuovo",
  "/investimenti",
  "/investimenti/gestione",
  "/investimenti/importa",
  "/carte",
  "/carte/nuova",
  "/allenamenti",
  "/allenamenti/schede",
  "/allenamenti/storico",
  "/agenda",
  "/agenda/compleanni",
  "/alimentazione",
  "/alimentazione/gestione",
  "/alimentazione/template",
  "/alimentazione/aggiungi",
  "/impostazioni",
  "/altro",
  "/altro/profilo",
  "/altro/buste-paga",
  "/altro/collegamenti",
  "/feedback",
  "/trading",
  "/trading/candele",
  "/trading/laboratorio",
  "/trading/glossario",
  "/trading/ripasso",
  "/trading/banche-centrali",
  "/assistente",
  "/oggi",
];

// Gli errori di rete si giudicano dalle risposte (che hanno l'URL), non dai
// messaggi "Failed to load resource" della console (che non lo hanno).
// Rumore atteso, non un difetto dell'app: 401/403 sulle rotte vietate al
// tester in sola lettura, script Vercel assenti fuori dalla piattaforma.
const CONSOLE_IGNORATA = [/^Failed to load resource/, /_vercel\//];

function osservaErrori(page: Page) {
  const errori: string[] = [];
  page.on("pageerror", (e) => errori.push(`JS: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const testo = m.text();
    if (!CONSOLE_IGNORATA.some((re) => re.test(testo))) errori.push(`console: ${testo.slice(0, 200)}`);
  });
  page.on("response", (r) => {
    const url = new URL(r.url());
    if (url.origin !== new URL(page.url()).origin || url.pathname.startsWith("/_vercel/")) return;
    if (r.status() >= 500 || r.status() === 404) errori.push(`HTTP ${r.status()} ${url.pathname}`);
  });
  return errori;
}

for (const percorso of PAGINE) {
  test(`${percorso} si apre ed è usabile su iPhone`, async ({ page }) => {
    const errori = osservaErrori(page);

    const risposta = await page.goto(percorso, { waitUntil: "domcontentloaded" });
    expect(risposta?.status(), "status HTTP").toBeLessThan(400);
    expect(new URL(page.url()).pathname, "non deve rimandare al login").not.toBe("/login");
    await page.waitForLoadState("networkidle").catch(() => {});

    // Barra superiore (PageHeader) o, nelle pagine della home Oggi, le pillole di navigazione.
    await expect(page.locator(".app-page-header, nav[aria-label='Navigazione principale']").first(), "intestazione").toBeVisible();
    // Ogni pagina ha esattamente un titolo (h1) visibile ai lettori di schermo.
    expect(await page.getByRole("heading", { level: 1 }).count(), "un solo titolo h1").toBe(1);
    // La tab bar non c'è più: navigazione dalle pillole in alto (dove la pagina le ha)
    // e pulsante Parla flottante in basso a destra.
    const tabBar = page.getByRole("navigation", { name: "Navigazione principale" });
    await expect(page.getByRole("button", { name: "Parla con Radar" }), "pulsante Parla").toBeVisible();

    // Nessuno scroll orizzontale.
    const larghezze = await page.evaluate(() => ({
      pagina: document.documentElement.scrollWidth,
      schermo: window.innerWidth,
    }));
    expect(larghezze.pagina, "scroll orizzontale").toBeLessThanOrEqual(larghezze.schermo + 1);

    // Tap target delle pillole di navigazione: almeno 44×44 (linee guida iOS).
    for (const box of await tabBar.locator("a, button").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), nome: el.getAttribute("aria-label") ?? el.textContent };
      })
    )) {
      expect(Math.min(box.w, box.h), `tap target "${box.nome}"`).toBeGreaterThanOrEqual(44);
    }

    // Pulsanti del design system, icone di riga, sottomenu e toolbar del
    // calendario: area tocco ≥ 44px (issue #151). I checkbox restano fuori.
    const piccoli = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(
        ".btn-primary, .btn-secondary, .btn-danger, .btn-icon, [role='tab'], .app-page-header a, .agenda-calendar .fc-button"
      )]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && Math.min(r.width, r.height) < 43.5)
        .slice(0, 5)
        .map(({ el, r }) => `<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 50)}"> ${Math.round(r.width)}x${Math.round(r.height)}`)
    );
    expect(piccoli, "tap target sotto 44px").toEqual([]);

    // Nessun testo sotto i 12px fuori dalla tab bar (regola di CLAUDE.md).
    const testiPiccoli = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Navigazione principale"]');
      const trovati: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const nodo = walker.currentNode;
        const el = nodo.parentElement;
        if (!el || !nodo.textContent?.trim() || nav?.contains(el) || el.closest("svg")) continue;
        const r = el.getBoundingClientRect();
        const stile = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || stile.visibility === "hidden") continue;
        const px = parseFloat(stile.fontSize);
        // Solo il nome del tag e la dimensione: il testo è un dato reale.
        if (px < 12) trovati.push(`<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 60)}"> ${px}px`);
      }
      return [...new Set(trovati)].slice(0, 5);
    });
    expect(testiPiccoli, "testo sotto i 12px").toEqual([]);

    // iPhone più stretti (375px, regressione #134): si restringe la stessa
    // pagina invece di ricaricarla, così ogni pagina costa un solo
    // caricamento al sito (limiti del piano gratuito Vercel).
    await page.setViewportSize({ width: 375, height: 812 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), {
        message: "scroll orizzontale a 375px",
        timeout: 5000,
      })
      .toBeLessThanOrEqual(1);

    expect(errori, "errori JS, console, 404 o 5xx").toEqual([]);
  });
}

// Regressione #152: i pulsanti della toolbar del calendario devono mostrare
// il focus da tastiera (FullCalendar azzera l'outline di suo).
test("/agenda: i pulsanti della toolbar mostrano il focus da tastiera", async ({ page }) => {
  await page.goto("/agenda", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const bottone = page.locator(".agenda-calendar .fc-button").first();
  await expect(bottone).toBeVisible();
  await page.keyboard.press("Tab");
  await bottone.focus({ timeout: 5000 });
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const stile = await bottone.evaluate((el) => {
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle, ombra: s.boxShadow };
  });
  expect(stile.outline !== "none" || stile.ombra !== "none", "focus visibile").toBe(true);
});

// Regressione #150: i modali grezzi sono dialoghi accessibili (role, focus
// dentro il pannello, Esc chiude).
test("/investimenti/gestione: il modale Aggiungi transazione è un dialogo e Esc lo chiude", async ({ page }) => {
  await page.goto("/investimenti/gestione", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("button", { name: /Aggiungi transazione/i }).first().click();
  const dialogo = page.locator('.modal-panel[role="dialog"]');
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toHaveAttribute("aria-modal", "true");
  expect(await dialogo.evaluate((el) => el.contains(document.activeElement)), "focus dentro il modale").toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialogo).toHaveCount(0);
});

// Regressione #321: l'area di tocco del giorno copre tutta la cella del mese,
// quindi la cella stessa deve essere alta almeno 44px su telefono.
test("/agenda: le celle del mese sono alte almeno 44px", async ({ page }) => {
  await page.goto("/agenda", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const celle = page.locator(".agenda-calendar .fc-dayGridMonth-view .fc-daygrid-day");
  if ((await celle.count()) === 0) test.skip(true, "vista mese non attiva");
  const basse = await celle.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().height)).filter((h) => h < 44)
  );
  expect(basse, "celle del mese sotto 44px").toEqual([]);
});

// #321: anche il box del link del giorno (non solo la cella) è alto almeno 44px.
test("/agenda: i link dei giorni del mese sono alti almeno 44px", async ({ page }) => {
  await page.goto("/agenda", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const link = page.locator(".agenda-calendar .fc-dayGridMonth-view .fc-daygrid-day-number");
  if ((await link.count()) === 0) test.skip(true, "vista mese non attiva");
  const bassi = await link.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().height)).filter((h) => h < 44)
  );
  expect(bassi, "link dei giorni sotto 44px").toEqual([]);
});

// Regressione #391: i comandi di "Movimenti per categoria" in Spese (erano i chip
// della legenda) devono essere alti almeno 44px su telefono.
test("/spese: i comandi per categoria sono alti almeno 44px su telefono", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/spese", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const chip = page.locator('[data-fb-area="spese.overview.torta"] button');
  const n = await chip.count();
  for (let i = 0; i < n; i++) {
    const box = await chip.nth(i).boundingBox();
    expect(box?.height ?? 0, "altezza chip").toBeGreaterThanOrEqual(43.5);
  }
});
