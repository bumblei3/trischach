import { expect, test } from "./base";
import type { Page } from "@playwright/test";

/** Fire's bishop mates Nature without capturing (only possible without grace). */
async function quietMate(page: Page, waterIsOut: boolean): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await page.evaluate((out) => {
    const g = window.game!;
    g.graceLeft = 0;
    if (!out) return;
    g.legacyDuel = true; // else Nature could capture its way out
    g.eliminatedFactions.add("water");
    for (const p of g.pieces) if (p.faction === "water") p.alive = false;
    g._rebuildOccupiedMap();
  }, waterIsOut);
  await page.click('[data-q="-5"][data-r="7"] .hex-polygon', { force: true });
  await page.click('[data-q="-3"][data-r="3"] .hex-polygon', { force: true });
}

test("mate without a capture clears the army and is announced", async ({
  page,
}) => {
  await quietMate(page, false);
  await expect(page.locator(".puzzle-hint-toast")).toContainText("Schachmatt");
  await expect(page.locator("#board-svg .piece-nature")).toHaveCount(0);
  await expect(page.locator("#status")).toContainText("Duell:");
});

test("mate without a capture that ends the game names the winner", async ({
  page,
}) => {
  await quietMate(page, true);
  await expect(page.locator("#status")).toHaveText("🏆 Feuer 🔥 hat gewonnen!");
  await expect(page.locator("#turn-indicator")).toBeHidden();

  // Puzzles use their own board, so they stay available after the game.
  await page.click("#puzzle-btn");
  await expect(page.locator("#puzzle-overlay .puzzle-box")).toBeVisible();
});
