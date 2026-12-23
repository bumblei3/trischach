import type { Page } from "@playwright/test";
import { expect, test } from "./base";

const dialog = "#solo-result-overlay.visible";
const history = (page: Page) =>
  page.evaluate(() => window.game.moveHistory.map((m) => m.notation));
const pieces = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#board-svg .piece")]
      .map((e) => e.getAttribute("transform")! + e.textContent)
      .sort(),
  );

/** Plays quiet first moves through the click handler of the board. */
async function play(page: Page, moves: number): Promise<void> {
  for (let i = 0; i < moves; i++) {
    await page.evaluate(() => {
      const { game, renderer } = window;
      for (const p of game.getAlivePieces()) {
        if (p.faction !== game.currentFaction || p.type !== "pawn") continue;
        const [target] = game.getLegalMoves(p).moves;
        if (!target) continue;
        renderer.onCellClick!(p.pos, null as never);
        renderer.onCellClick!(target, null as never);
        return;
      }
    });
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#board-svg .piece").first()).toBeVisible();
  await expect(page.locator(dialog)).toHaveCount(0);
});

test("a running game goes on after a reload", async ({ page }) => {
  await play(page, 4);
  const before = [await history(page), await pieces(page)];
  expect(before[0]).toHaveLength(4);
  await page.reload();
  await expect(page.locator(dialog)).toContainText("Züge bisher: 4");
  await page.locator("#solo-result-close").click();
  await expect(page.locator(dialog)).toHaveCount(0);
  await expect(page.locator("#move-log .move-entry")).toHaveCount(4);
  expect([await history(page), await pieces(page)]).toEqual(before);
  await expect(page.locator("#turn-indicator")).toContainText("Wasser");
  await page.locator("#undo-btn").click();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(3);
});

test("a new game instead forgets the old one", async ({ page }) => {
  await play(page, 4);
  await page.reload();
  await page.locator("#solo-result-new").click();
  await expect(page.locator(dialog)).toHaveCount(0);
  expect(await history(page)).toEqual([]);
  await page.reload();
  await expect(page.locator("#board-svg .piece").first()).toBeVisible();
  await expect(page.locator(dialog)).toHaveCount(0);
});

test("the engine waits for the answer, then plays on", async ({ page }) => {
  await play(page, 4);
  await page.evaluate(() => {
    const key = "trischach-settings";
    const settings = JSON.parse(localStorage.getItem(key) ?? "{}");
    settings.humanFaction = "fire";
    localStorage.setItem(key, JSON.stringify(settings));
  });
  await page.reload();
  await expect(page.locator(dialog)).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(await history(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator(dialog)).toHaveCount(0);
  await expect
    .poll(async () => (await history(page)).length, { timeout: 20000 })
    .toBeGreaterThanOrEqual(6);
  await expect(page.locator("#turn-indicator")).toContainText("Feuer");
});

test("looking at an earlier move keeps the running game", async ({ page }) => {
  await play(page, 4);
  await page.locator("#move-log .move-entry").first().click();
  await expect(page.locator("#replay-controls")).toBeVisible();
  await page.reload();
  await expect(page.locator(dialog)).toContainText("Züge bisher: 4");
});

test("a game that no longer fits the rules is dropped", async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "trischach-saved-game",
      JSON.stringify({ starter: "fire", moves: Array(3).fill([0, 0, 1, 0]) }),
    ),
  );
  await page.reload();
  await page.locator("#solo-result-close").click();
  await expect(page.getByText("passt nicht mehr")).toBeVisible();
  expect(await history(page)).toEqual([]);
  await page.reload();
  await expect(page.locator("#board-svg .piece").first()).toBeVisible();
  await expect(page.locator(dialog)).toHaveCount(0);
});
