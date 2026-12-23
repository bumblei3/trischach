/** Two features used at the same time. Found by clicking at random. */
import type { Page } from "@playwright/test";
import { expect, test } from "./base";

/** Moves the first piece that can; a capture is preferred if asked for. */
const play = (page: Page, capture = false) =>
  page.evaluate((capture) => {
    const { game, renderer } = window;
    for (const p of game.getAlivePieces()) {
      if (p.faction !== game.currentFaction) continue;
      const { moves, attacks } = game.getLegalMoves(p);
      const target = capture ? attacks[0] : p.type === "pawn" && moves[0];
      if (!target) continue;
      renderer.onCellClick!(p.pos, null as never);
      renderer.onCellClick!(target, null as never);
      return;
    }
  }, capture);

/** Pieces on the board against pieces in the game. */
const differences = (page: Page) =>
  page.evaluate(() => {
    const { game, renderer } = window;
    const alive = game.getAlivePieces();
    const shown = document.querySelectorAll("#board-svg .piece").length;
    return [
      shown === alive.length ? "" : `${shown} shown, ${alive.length} alive`,
      ...alive
        .filter(
          (p) =>
            renderer.pieceElements.get(p.id)?.hexKey !== p.pos.key ||
            game.getPieceAt(p.pos) !== p,
        )
        .map((p) => p.id),
    ].filter(Boolean);
  });

const moves = (page: Page) =>
  page.evaluate(() => window.game.moveHistory.length);

test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto("/");
  await expect(page.locator("#board-svg .piece").first()).toBeVisible();
});

test("changing the side during a capture still updates the board", async ({
  page,
}) => {
  await page.evaluate(() => {
    const { game } = window;
    const at = (id: string, q: number, r: number) => {
      const p = game.pieces.find((x) => x.id === id)!;
      p.pos = new window.__trischachTestHex(q, r);
    };
    const pawn = (f: string) =>
      game.pieces.find((p) => p.faction === f && p.type === "rook")!.id;
    at(pawn("fire"), -2, 3);
    at(pawn("nature"), -2, 2);
    game._rebuildOccupiedMap();
    game.graceLeft = 0;
    for (const p of game.pieces) window.renderer.renderPiece(p);
    const rook = game.pieces.find((p) => p.id === pawn("fire"))!;
    window.renderer.onCellClick!(rook.pos, null as never);
    window.renderer.onCellClick!(
      new window.__trischachTestHex(-2, 2),
      null as never,
    );
  });
  await expect(page.locator("#combat-overlay.visible")).toHaveCount(1);
  await page.evaluate(() =>
    document
      .querySelector<HTMLElement>('#play-as [data-play-as="water"]')!
      .click(),
  );
  await expect(page.locator("#combat-overlay.visible")).toHaveCount(0, {
    timeout: 8000,
  });
  expect(await differences(page)).toEqual([]);
  await expect(page.locator("#captures-fire .captured-piece")).toHaveCount(1);
});

test("auto play goes on after a move by hand", async ({ page }) => {
  await page.locator("#auto-battle-btn").click();
  await page.waitForTimeout(420); // its search is running now
  await play(page);
  const before = await moves(page);
  await expect
    .poll(() => moves(page), { timeout: 15000 })
    .toBeGreaterThan(before + 1);
});

test("a replay only shows, and can be played on from there", async ({
  page,
}) => {
  for (let i = 0; i < 5; i++) await play(page);
  await page.locator("#move-log .move-entry").nth(1).click();
  await expect(page.locator("#replay-move-info")).toContainText("2 / 5");
  expect(await differences(page)).toEqual([]);

  await play(page);
  await expect(page.getByText("In der Wiederholung kannst du")).toBeVisible();
  expect(await moves(page)).toBe(5);
  await page.locator("#auto-battle-btn").click();
  await expect(page.locator("#auto-battle-btn")).not.toHaveClass(/active/);

  await page.locator("#replay-continue").click();
  await expect(page.locator("#replay-controls")).toBeHidden();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(2);
  await play(page);
  await expect(page.locator("#move-log .move-entry")).toHaveCount(3);
  expect(await differences(page)).toEqual([]);
  await page.locator("#undo-btn").click();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(2);
});

test("a loaded file opens at its end and can be played on", async ({
  page,
}) => {
  await page.locator('input[type="file"]').setInputFiles({
    name: "partie.tspn",
    mimeType: "text/plain",
    buffer: Buffer.from(
      '[Start "fire"]\n[RPS "on"]\n[Grace "6"]\n[Version "1.3"]\n\n' +
        "1. fire_Pawn_-4,6:-4,5 water_Pawn_1,-1:0,0\n",
    ),
  });
  await expect(page.locator("#replay-move-info")).toContainText("2 / 2");
  await page.locator("#replay-prev").click();
  expect(await differences(page)).toEqual([]);
  await page.locator("#replay-continue").click();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(1);
  await expect(page.locator("#turn-indicator")).toContainText("Wasser");
});
