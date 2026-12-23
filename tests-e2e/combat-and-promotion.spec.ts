import type { Page } from "@playwright/test";
import { expect, test } from "./base";

const cell = (page: Page, q: number, r: number) =>
  page.locator(`[data-q="${q}"][data-r="${r}"] .hex-polygon`);

/** Sets up a few pieces; Fire is to move. */
async function setUp(
  page: Page,
  pieces: [string, string, number, number][],
): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await page.evaluate((list) => {
    const { game, renderer } = window;
    const Hex = window.__trischachTestHex;
    for (const p of game.pieces) {
      p.alive = false;
      renderer.removePiece(p.id);
    }
    for (const [faction, type, q, r] of list) {
      const piece = game.pieces.find(
        (p) => !p.alive && p.faction === faction && p.type === type,
      )!;
      piece.alive = true;
      piece.pos = new Hex(q, r);
      renderer.renderPiece(piece);
    }
    game._rebuildOccupiedMap();
    game.graceLeft = 0; // checks are allowed
  }, pieces);
}

const kings: [string, string, number, number][] = [
  ["fire", "king", -3, 7],
  ["nature", "king", -5, 3],
  ["water", "king", 2, 1],
];

test("the combat box closes on a tap, but not before it is visible", async ({
  page,
}) => {
  await setUp(page, [
    ...kings,
    ["fire", "rook", -2, 4],
    ["nature", "knight", -2, 2],
  ]);
  await cell(page, -2, 4).click({ force: true });
  await cell(page, -2, 2).click({ force: true });
  const box = page.locator("#combat-overlay.visible");
  await expect(box).toHaveCount(1);
  await page.mouse.click(5, 5); // still sliding: ignored
  await expect(box).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(box).toContainText("Tippen für weiter");
  await page.mouse.click(5, 5);
  await expect(box).toHaveCount(0, { timeout: 500 });
  await expect(page.locator("#board-svg .piece")).toHaveCount(4);
  await expect(page.locator("#turn-indicator")).toContainText("Wasser");
});

test("undo takes back a promotion as one move", async ({ page }) => {
  await setUp(page, [...kings, ["fire", "pawn", 0, -1]]);
  await cell(page, 0, -1).click({ force: true });
  await cell(page, 0, -2).click({ force: true });
  await expect(page.locator("#promotion-overlay.visible")).toHaveCount(1);
  await page.keyboard.press("q");
  await expect(page.locator("#move-log .move-entry")).toHaveCount(2);
  await page.locator("#undo-btn").click();
  await expect(page.locator("#move-log .move-entry")).toHaveCount(0);
  await expect(page.locator("#turn-indicator")).toContainText("Feuer");
  const pawn = await page.evaluate(() => {
    const p = window.game.pieces.find(
      (x) => x.alive && x.faction === "fire" && x.type !== "king",
    )!;
    return [p.type, p.pos.q, p.pos.r].join();
  });
  expect(pawn).toBe("pawn,0,-1");
  await expect(
    page.locator("#board-svg .piece-fire", { hasText: "♟" }),
  ).toHaveCount(1);
});

test("promotion: the keys work after the fade-in, and Tab skips closed dialogs", async ({
  page,
}) => {
  await setUp(page, [...kings, ["fire", "pawn", 0, -1]]);
  await cell(page, 0, -1).click({ force: true });
  await cell(page, 0, -2).click({ force: true });
  const dialog = page.locator("#promotion-overlay.visible");
  await expect(dialog).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.keyboard.press("n");
  await expect(dialog).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      window.game.pieces.some(
        (p) => p.alive && p.faction === "fire" && p.type === "knight",
      ),
    ),
  ).toBe(true);
  const reached: string[] = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    reached.push(
      await page.evaluate(
        () =>
          document.activeElement?.closest('[id$="-overlay"]:not(.visible)')
            ?.id ?? "",
      ),
    );
  }
  expect(reached.filter(Boolean)).toEqual([]);
});
