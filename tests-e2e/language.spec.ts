import { test, expect } from "./base";

// i18n stage 1: static UI texts switch German <-> English in the
// settings modal, persist across reloads, and set the html lang.
// Dynamic strings generated in main.ts (toasts, menus, tutorial)
// intentionally stay German at this stage.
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
});
