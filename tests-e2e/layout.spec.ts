import { test, expect } from "./base";

// Brett und alle Knöpfe müssen ohne Scrollen sichtbar sein. Früher lag die
// Grundreihe von Feuer bei 1280×720 unter dem Bildrand.
for (const [width, height] of [
  [1920, 1080],
  [1366, 768],
  [1280, 720],
  [1024, 768],
] as const) {
  test(`passt ohne Scrollen ins Fenster (${width}×${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#board-svg .piece");
    await expect(page.locator("#board-svg")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#settings-btn")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#move-log")).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      ),
    ).toBeLessThanOrEqual(0);

    // Auch gedreht: alle 45 Figuren sichtbar, die Seite wächst nicht.
    await page.locator("#rotate-btn").click();
    await page.waitForTimeout(800);
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll("#board-svg .piece")].filter((el) => {
          const b = el.getBoundingClientRect();
          return b.top < 0 || b.bottom > window.innerHeight;
        }).length,
    );
    expect(hidden).toBe(0);
  });
}

test("Analyse erscheint im sichtbaren Bereich (1280×720)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#board-svg .piece");
  await page.locator("#analyze-btn").click();
  await expect(page.locator(".analysis-san")).toBeVisible({ timeout: 20000 });
  await expect(page.locator("#replay-analysis")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#replay-analysis")).not.toContainText("Matt");
});

test("Handy: keine waagerechte Scrollleiste, Brett vor den Knöpfen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#board-svg .piece");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const board = (await page.locator("#board-svg").boundingBox())!;
  const button = (await page.locator("#restart-btn").boundingBox())!;
  expect(board.y + board.height).toBeLessThanOrEqual(button.y);
});

test("Handy: das Brett bleibt stehen, wenn der Hinweis umbricht", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#board-svg .piece");
  const top = (text: string) =>
    page.evaluate((value) => {
      document.getElementById("status")!.textContent = value;
      return document.getElementById("board-svg")!.getBoundingClientRect().top;
    }, text);
  const short = await top("KI denkt");
  for (const text of [
    "Wähle eine Figur · noch 6 Züge ohne Schach",
    "Vorsicht: Auf gestrichelten Feldern droht dir Matt",
    "⚠️ Schach — Wasser 🌊 muss dem Schach entkommen",
  ]) {
    expect(await top(text)).toBe(short);
  }
});

test("Verlauf: der Zug unter dem Zeiger ist auf dem Brett markiert", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#board-svg .piece");
  const cell = (q: number, r: number) =>
    page.locator(`[data-q="${q}"][data-r="${r}"] .hex-polygon`);
  await cell(-3, 6).click({ force: true });
  await cell(-3, 5).click({ force: true });
  const marked = page.locator(".highlight-log-move");
  await expect(marked).toHaveCount(0);
  await page.locator("#move-log .move-entry").hover();
  await expect(marked).toHaveCount(2);
  await expect(cell(-3, 5)).toHaveClass(/highlight-log-move/);
  await page.locator("#header").hover();
  await expect(marked).toHaveCount(0);
});
