import { expect, test } from "./base";

test("mate warning: dangerous targets are dashed and can be switched off", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  const pawn = page.locator('[data-q="-2"][data-r="6"] .hex-polygon');
  const marks = page.locator(".highlight-mate-danger");

  await pawn.click({ force: true });
  await expect(page.locator(".highlight-move").first()).toBeAttached();
  await expect(marks).toHaveCount(0);
  await pawn.click({ force: true });

  // Without the grace period, Water could mate Fire at once.
  await page.evaluate(() => {
    window.game.graceLeft = 0;
  });
  await pawn.click({ force: true });
  await expect(marks.first()).toBeAttached();
  await expect(page.locator("#status")).toContainText("droht dir Matt");

  await page.locator("#mate-warning-toggle").evaluate((el) => {
    (el as HTMLInputElement).click();
  });
  await expect(marks).toHaveCount(0);
  await expect(page.locator("#status")).not.toContainText("droht dir Matt");
  await page.reload();
  await expect(page.locator("#mate-warning-toggle")).not.toBeChecked();
});
