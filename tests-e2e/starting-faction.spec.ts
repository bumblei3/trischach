import { test, expect } from "./base";

test("next game starts with the next faction, also after a reload", async ({
  page,
}) => {
  const turn = page.locator("#turn-indicator");
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece");
  await expect(turn).toContainText("Feuer");

  // A restart without a move keeps the starter.
  await page.click("#restart-btn");
  await expect(turn).toContainText("Feuer");

  await page.click("#auto-battle-btn");
  await expect(page.locator("#move-log .move-entry").nth(1)).toBeVisible({
    timeout: 20000,
  });
  await page.click("#restart-btn");
  await expect(turn).toContainText("Wasser");
  await page.reload();
  await page.waitForSelector("#board-svg .piece");
  await expect(turn).toContainText("Wasser");
});
