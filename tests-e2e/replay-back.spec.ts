import type { Page } from "@playwright/test";
import { expect, test } from "./base";

const board = (page: Page) =>
  page.evaluate(() => ({
    history: window.game.moveHistory.map((m) => m.notation),
    pieces: [...document.querySelectorAll("#board-svg .piece")]
      .map((e) => e.getAttribute("transform")! + e.textContent)
      .sort(),
    turn: document.getElementById("turn-indicator")!.textContent,
    log: document.querySelectorAll("#move-log .move-entry").length,
  }));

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

const startFile = (rps: string) => ({
  name: "partie.tspn",
  mimeType: "text/plain",
  buffer: Buffer.from(
    `[Start "fire"]\n[RPS "${rps}"]\n[Grace "6"]\n[Version "1.3"]\n\n1. fire_Pawn_-4,6:-4,5\n`,
  ),
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#board-svg .piece").first()).toBeVisible();
});

test("back from an earlier move to the running game", async ({ page }) => {
  await play(page, 5);
  const before = await board(page);
  await page.locator("#move-log .move-entry").nth(1).click();
  await expect(page.locator("#replay-back")).toBeVisible();
  await page.locator("#replay-first").click();
  // A second jump starts from the replay and must not replace the own game.
  await page.locator("#move-log .move-entry").nth(2).click();
  await page.locator("#replay-back").click();
  await expect(page.locator("#replay-controls")).toBeHidden();
  expect(await board(page)).toEqual(before);
  await play(page, 1);
  await expect(page.locator("#move-log .move-entry")).toHaveCount(6);
  await page.locator("#undo-btn").click();
  await page.locator("#undo-btn").click();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(4);
});

test("back from a loaded file, with the own settings", async ({ page }) => {
  await play(page, 4);
  const before = await board(page);
  const file = page.locator('input[type="file"]');
  await file.setInputFiles(startFile("off"));
  await expect(page.locator("#replay-move-info")).toContainText("/ 1");
  await page.locator("#replay-back").click();
  await expect(page.locator("#replay-controls")).toBeHidden();
  expect(await board(page)).toEqual(before);
  expect(await page.evaluate(() => window.game.rpsEnabled)).toBe(true);
});

test("without an own game there is nothing to go back to", async ({ page }) => {
  await page.locator('input[type="file"]').setInputFiles(startFile("off"));
  await expect(page.locator("#replay-controls")).toBeVisible();
  await expect(page.locator("#replay-back")).toBeHidden();
  await page.locator("#restart-btn").click();
  await expect(page.locator("#replay-controls")).toBeHidden();
  // The file was played without rock-paper-scissors, the new game is not.
  expect(await page.evaluate(() => window.game.rpsEnabled)).toBe(true);
});

test("games after a replay still count in the statistics", async ({ page }) => {
  await play(page, 3);
  await page.locator("#move-log .move-entry").first().click();
  await page.locator("#replay-back").click();
  const count = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("trischach-game-stats") ?? "{}")
          .totalGames ?? 0,
    );
  expect(await count()).toBe(0);
  await page.evaluate(() => window.game.onGameOver?.("fire"));
  expect(await count()).toBe(1);
  // Every game counts with its own moves, not less those of the last one.
  await page.locator("#restart-btn").click();
  await play(page, 4);
  await page.evaluate(() => window.game.onGameOver?.("fire"));
  const stored = await page.evaluate(() =>
    localStorage.getItem("trischach-game-stats"),
  );
  const moves = JSON.parse(stored!).recent.map(
    (r: { moves: number }) => r.moves,
  );
  expect(moves.sort()).toEqual([3, 4]);
});
