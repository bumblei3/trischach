import { expect, test } from "./base";

test("coordinates are hidden until switched on, and stay on after a reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  const label = page.locator("#board-svg .hex-label").first();
  await expect(label).toBeHidden();

  await page.click("#settings-btn");
  await page.locator("label.switch:has(#coords-toggle)").click();
  await page.click("#settings-close");
  await expect(label).toBeVisible();

  await page.reload();
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await expect(page.locator("#board-svg .hex-label").first()).toBeVisible();
});

test("light theme brightens the board", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  const fill = () =>
    page
      .locator("#board-svg .zone-triangle")
      .first()
      .evaluate((el) => getComputedStyle(el).fill);
  expect(await fill()).toBe("rgb(30, 30, 50)");
  await page.click("#darkmode-btn");
  await expect.poll(fill).toBe("rgb(230, 233, 240)");
});
