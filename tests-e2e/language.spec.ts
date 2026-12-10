import { test, expect } from "./base";

// i18n stage 1: static UI texts switch German <-> English in the
// settings modal, persist across reloads, and set the html lang.
// Since stage 4 the runtime texts (menus, tutorial, puzzles, statistics)
// follow the language too.
test.describe("UI language (stage 1: static texts)", () => {
  test("switching to English translates static controls", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await expect(page.locator("#restart-btn")).toContainText("Neu");

    await page.click("#settings-btn");
    await expect(page.locator("#settings-overlay")).toBeVisible();
    await page.selectOption("#language-select", "en");

    await expect(page.locator("#restart-btn")).toContainText("New");
    await expect(page.locator("#settings-title")).toContainText("Settings");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // Dynamic texts refreshed on switch (stage 2).
    await expect(page.locator("#auto-battle-btn")).toContainText("Auto-play");
    await expect(page.locator("#depth-label")).toContainText("AI: Hard");
    await expect(page.locator("#turn-indicator")).toContainText("Fire");
  });

  test("persisted English applies on startup", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("trischach-language", "en");
      } catch {
        /* ignore */
      }
    });
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await expect(page.locator("#restart-btn")).toContainText("New");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("stage 4: menus, tutorial and puzzles in English", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("trischach-language", "en");
      } catch {
        /* ignore */
      }
    });
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await expect(page.locator("#turn-label")).toHaveText("To move:");

    await page.click("#tutorial-btn");
    await expect(page.locator("#tutorial-title")).toHaveText("The board");
    await expect(page.locator("#tutorial-next")).toContainText("Next");
    await page.click("#tutorial-skip");

    await page.click("#stats-btn");
    await expect(page.locator(".puzzle-title")).toHaveText("📊 Statistics");
    await expect(page.locator("#stats-reset-btn")).toHaveText("🗑 Reset");
    await page.click("#stats-close-btn");

    await page.click("#puzzle-btn");
    await expect(page.locator("#puzzle-generate-btn")).toHaveText(
      "🔄 Generate new",
    );
    await expect(page.locator("#puzzle-menu-info")).toContainText(
      "Daily puzzle",
    );

    // Screen reader labels on the board follow the language as well.
    const labels = await page
      .locator("#board-svg [aria-label^='Hex']")
      .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    expect(labels.some((l) => l?.includes("Fire King"))).toBe(true);
    expect(labels.some((l) => /Feuer|König/.test(l ?? ""))).toBe(false);
  });

  test("stage 4: switching back to German restores the menus", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.click("#settings-btn");
    await page.selectOption("#language-select", "en");
    await page.selectOption("#language-select", "de");
    await page.keyboard.press("Escape");
    await page.click("#stats-btn");
    await expect(page.locator(".puzzle-title")).toHaveText("📊 Statistiken");
  });
});
