import { test, expect } from "./base";
import fs from "fs";
import path from "path";

// Mate-puzzle board regression coverage. Three prod bugs hid behind
// "overlay opens" tests: (1) main.ts had a duplicate simple FEN parser
// that could not read the shipped rich FENs (explicit piece ids), so
// every shipped puzzle board rendered EMPTY; (2) correct puzzle moves
// never moved a piece on the board (makePuzzleMove only advances the
// in-memory state); (3) puzzle progress was saved but never restored
// after a reload, so "Fortsetzen" vanished. These specs drive the real
// flows against the shipped puzzles.json data.

interface ShippedMove {
  pieceId: string;
  from: { q: number; r: number };
  to: { q: number; r: number };
  isCapture: boolean;
}

interface ShippedPuzzle {
  id: string;
  fen: string;
  solution: ShippedMove[];
  mateIn: number;
  difficulty: string;
  faction: string;
  createdAt: number;
  initialMoves: unknown[];
}

const puzzles = (
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "puzzles.json"), "utf-8"),
  ) as { puzzles: ShippedPuzzle[] }
).puzzles;

test.describe("Mate puzzle board", () => {
  test.beforeEach(async ({ page }) => {
    // Serve the shipped pool locally (dev server does not expose the
    // repo-root puzzles.json; production copies it to dist/).
    await page.route("**/puzzles.json", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ puzzles }),
      }),
    );
  });

  test("a generated puzzle renders its pieces (rich FEN with piece ids)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });

    await page.click("#puzzle-btn");
    await expect(page.locator("#puzzle-overlay")).toBeVisible();
    await page.click("#puzzle-generate-btn");

    const first = page.locator("#puzzle-overlay .puzzle-move[data-index='0']");
    await expect(first).toBeVisible({ timeout: 15000 });
    await first.click();

    await expect(page.locator("#puzzle-board-svg .piece").first()).toBeVisible({
      timeout: 15000,
    });
    const count = await page.locator("#puzzle-board-svg .piece").count();
    expect(count).toBeGreaterThan(5);
  });

  test("progress survives reload: Fortsetzen resumes at the played position and moves land on the board", async ({
    page,
  }) => {
    const puzzle = puzzles.find(
      (p) =>
        p.solution.length === 3 &&
        p.solution[1] !== undefined &&
        !p.solution[1].isCapture,
    );
    expect(puzzle).toBeTruthy();

    const blob = JSON.stringify({
      currentPuzzleId: puzzle!.id,
      puzzle,
      currentMoveIndex: 1,
      userMoves: [puzzle!.solution[0]],
      startTime: Date.now(),
      isComplete: false,
      isFailed: false,
      hintUsed: false,
    });
    await page.addInitScript((blobJson: string) => {
      try {
        localStorage.setItem("trischach-puzzle-progress", blobJson);
      } catch {
        /* ignore */
      }
    }, blob);

    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.waitForTimeout(800);

    await page.click("#puzzle-btn");
    const cont = page.locator("#puzzle-continue-btn");
    await expect(cont).toBeVisible({ timeout: 15000 });
    await cont.click();

    await expect(page.locator("#puzzle-board-svg .piece").first()).toBeVisible({
      timeout: 15000,
    });
    // Resume replays solution[0] onto the board and marks it correct.
    await expect(
      page.locator("#puzzle-solution-list .puzzle-move.correct"),
    ).toHaveCount(1);

    // Play solution[1] via keyboard: focus the piece's cell, Enter to
    // select, focus the target cell, Enter to move. The piece must
    // actually move on the board (transform changes), not just advance
    // the solution list.
    const move2 = puzzle!.solution[1]!;
    const pieceLocator = page.locator(
      `#puzzle-board-svg .piece[data-piece-id="${move2.pieceId}"]`,
    );
    await expect(pieceLocator).toHaveCount(1);
    const before = await pieceLocator.getAttribute("transform");

    await page
      .locator(
        `#puzzle-board-svg .hex-cell[data-q="${move2.from.q}"][data-r="${move2.from.r}"]`,
      )
      .focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await page
      .locator(
        `#puzzle-board-svg .hex-cell[data-q="${move2.to.q}"][data-r="${move2.to.r}"]`,
      )
      .focus();
    await page.keyboard.press("Enter");

    await expect(
      page.locator("#puzzle-solution-list .puzzle-move.correct"),
    ).toHaveCount(2);
    const after = await page
      .locator(`#puzzle-board-svg .piece[data-piece-id="${move2.pieceId}"]`)
      .getAttribute("transform");
    expect(after).not.toBe(before);

    // Final move with real mouse clicks on the cells (pieces render
    // with pointer-events:none, so the click lands on the cell beneath
    // the glyph and arrives as pointerdown -> onCellClick).
    const move3 = puzzle!.solution[2]!;
    await page
      .locator(
        `#puzzle-board-svg .hex-cell[data-q="${move3.from.q}"][data-r="${move3.from.r}"]`,
      )
      .click();
    await page.waitForTimeout(300);
    await page
      .locator(
        `#puzzle-board-svg .hex-cell[data-q="${move3.to.q}"][data-r="${move3.to.r}"]`,
      )
      .click();
    await expect(page.locator(".puzzle-title")).toContainText("Gelöst");
  });
});
