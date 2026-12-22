import { expect, test } from "./base";

test("grace period: hint counts down and a check is refused with a reason", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await expect(page.locator("#status")).toContainText(
    "noch 6 Züge ohne Schach",
  );

  // This bishop move would mate Nature at once.
  const cell = (q: number, r: number) =>
    page.locator(`[data-q="${q}"][data-r="${r}"] .hex-polygon`);
  await cell(-5, 7).click({ force: true });
  await cell(-2, 1).click({ force: true });
  await expect(page.locator(".puzzle-hint-toast")).toContainText(
    "darf niemand Schach geben",
  );
  await expect(page.locator("#move-log .move-entry")).toHaveCount(0);

  await cell(-3, 6).click({ force: true });
  await cell(-3, 5).click({ force: true });
  await expect(page.locator("#status")).toContainText(
    "noch 5 Züge ohne Schach",
  );
});
