import { expect, test } from "./base";

/** The menu on a piece must do the same as the buttons beside the board. */
test("piece menu: undo takes back the last move and copy copies the game", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  const move = await page.evaluate(() => {
    const { game } = window;
    const piece = game.pieces.find(
      (p) => p.faction === "fire" && game.getLegalMoves(p).moves.length > 0,
    )!;
    const to = game.getLegalMoves(piece).moves[0]!;
    return {
      from: { q: piece.pos.q, r: piece.pos.r },
      to: { q: to.q, r: to.r },
    };
  });
  const cell = (h: { q: number; r: number }) =>
    page.locator(`#board-svg .hex-cell[data-q="${h.q}"][data-r="${h.r}"]`);
  await cell(move.from).click({ force: true });
  await cell(move.to).click({ force: true });
  await expect(page.locator("#move-log .move-entry")).toHaveCount(1);

  const openMenu = async () => {
    await page.evaluate(() => {
      const { game, renderer } = window;
      const piece = game.pieces.find(
        (p) => p.alive && p.faction === game.currentFaction,
      )!;
      renderer.onPieceLongPress!(piece, { clientX: 300, clientY: 300 });
    });
    await expect(page.locator("#piece-context-menu")).toBeVisible();
  };

  await openMenu();
  await page.click('#piece-context-menu [data-action="copy"]');
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("1.");

  await openMenu();
  await page.click('#piece-context-menu [data-action="undo"]');
  await expect(page.locator("#piece-context-menu")).toHaveCount(0);
  await expect(page.locator("#move-log .move-entry")).toHaveCount(0);
  await expect(page.locator("#turn-indicator")).toContainText("Feuer");
});
