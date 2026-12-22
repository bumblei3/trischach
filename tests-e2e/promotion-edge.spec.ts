import { expect, test } from "./base";

test("a pawn that captures onto the side of the board asks for the new piece", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await page.evaluate(() => {
    const g = window.game!;
    const PT = window.__trischachTestTypes!.PIECE_TYPE;
    const Piece = window.__trischachTestPiece!;
    const Hex = window.__trischachTestHex!;
    g.pieces = [
      new Piece(PT.PAWN, "fire", new Hex(1, 4)),
      new Piece(PT.KING, "fire", new Hex(-3, 6)),
      new Piece(PT.PAWN, "nature", new Hex(2, 3)),
      new Piece(PT.KING, "water", new Hex(-3, 3)),
      new Piece(PT.KING, "nature", new Hex(-1, 1)),
    ];
    g._rebuildOccupiedMap();
    g.graceLeft = 0;
    g.onUpdate?.();
  });
  await page.click('[data-q="1"][data-r="4"] .hex-polygon', { force: true });
  await page.click('[data-q="2"][data-r="3"] .hex-polygon', { force: true });

  await expect(page.locator("#promotion-overlay")).toHaveClass(/visible/);
  await page.locator('.promotion-choice[data-type="knight"]').click();
  const type = await page.evaluate(
    () => window.game!.pieces.find((p) => p.alive && p.pos.key === "2,3")?.type,
  );
  expect(type).toBe("knight");
});
