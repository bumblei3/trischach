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
